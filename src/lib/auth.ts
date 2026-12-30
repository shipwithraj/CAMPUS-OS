import crypto from "crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, type Role } from "@/db/schema";
import { HttpError } from "./http";

export const COOKIE_NAME = "campus_token";

/** Values that appear in templates and must never be used for signing. */
const PLACEHOLDER_SECRETS = new Set([
  "change-me-to-a-long-random-string",
  "campusos-local-dev-secret",
  "your-secret-key",
  "your_jwt_secret",
  "secret",
  "changeme",
]);

/**
 * Resolves the JWT signing key.
 *
 * Previously this fell back to the hardcoded literal "campusos-local-dev-secret".
 * Because session tokens are HS256 and verified by HMAC alone, that publicly
 * known constant let anyone forge an admin session. Now a placeholder or missing
 * value produces a random per-process key instead — never a guessable constant —
 * and the operator is told exactly what to set.
 */
function resolveSecret(): Buffer {
  const raw = process.env.JWT_SECRET?.trim();

  if (raw && !PLACEHOLDER_SECRETS.has(raw.toLowerCase()) && raw.length >= 32) {
    return Buffer.from(raw, "utf8");
  }

  const reason = !raw
    ? "JWT_SECRET is not set"
    : PLACEHOLDER_SECRETS.has(raw.toLowerCase())
      ? "JWT_SECRET is still the placeholder value from .env.example"
      : "JWT_SECRET is shorter than 32 characters";

  // `auth` is bundled into several entrypoints, so warn only once per process.
  const g = globalThis as typeof globalThis & { __campusosJwtWarned?: boolean };
  if (!g.__campusosJwtWarned) {
    g.__campusosJwtWarned = true;
    console.warn(
      `[auth] ${reason}. Using a random secret for this process: existing logins are\n` +
        "[auth] invalidated on restart and multiple instances cannot share sessions.\n" +
        "[auth] Generate a permanent one with:\n" +
        `[auth]   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"\n` +
        "[auth] then set JWT_SECRET in .env.",
    );
  }
  return crypto.randomBytes(48);
}

const SECRET = resolveSecret();

const b64 = (input: Buffer | string) => Buffer.from(input).toString("base64url");
const sign = (data: string) => crypto.createHmac("sha256", SECRET).update(data).digest("base64url");

/** Signs an HS256 JWT. */
export function signToken(payload: Record<string, unknown>, expiresInSec: number): string {
  const now = Math.floor(Date.now() / 1000);
  const head = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64(JSON.stringify({ ...payload, iat: now, exp: now + expiresInSec }));
  return `${head}.${body}.${sign(`${head}.${body}`)}`;
}

/** Verifies signature + expiry; returns payload or null. */
export function verifyToken<T extends Record<string, unknown>>(token: string): (T & { exp: number }) | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const expected = Buffer.from(sign(`${parts[0]}.${parts[1]}`));
  const given = Buffer.from(parts[2]);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    if (typeof payload.exp !== "number" || payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(password, salt, 64);
  return `${salt.toString("hex")}:${key.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [saltHex, keyHex] = stored.split(":");
  if (!saltHex || !keyHex) return false;
  const key = crypto.scryptSync(password, Buffer.from(saltHex, "hex"), 64);
  const expected = Buffer.from(keyHex, "hex");
  return expected.length === key.length && crypto.timingSafeEqual(expected, key);
}

export type SessionUser = typeof users.$inferSelect;

export function publicUser(u: SessionUser) {
  const { passwordHash: _omit, ...rest } = u;
  void _omit;
  return rest;
}

async function readToken(req?: Request): Promise<string | null> {
  const header = req?.headers.get("authorization");
  if (header?.startsWith("Bearer ")) return header.slice(7);
  const store = await cookies();
  return store.get(COOKIE_NAME)?.value ?? null;
}

export async function getSession(req?: Request): Promise<SessionUser | null> {
  const token = await readToken(req);
  if (!token) return null;
  const payload = verifyToken<{ sub: number; typ: string }>(token);
  if (!payload || payload.typ !== "session") return null;
  const [user] = await db.select().from(users).where(eq(users.id, Number(payload.sub)));
  return user ?? null;
}

/** Requires an authenticated, non-suspended user, optionally restricted to roles. */
export async function requireUser(req: Request, roles?: Role[]): Promise<SessionUser> {
  const user = await getSession(req);
  if (!user) throw new HttpError(401, "Please sign in to continue");
  if (user.suspended) throw new HttpError(403, "Your account is suspended. Contact the administrator.");
  if (roles && !roles.includes(user.role)) throw new HttpError(403, "You do not have permission to perform this action");
  return user;
}

export function sessionToken(user: SessionUser) {
  return signToken({ sub: user.id, role: user.role, typ: "session" }, 60 * 60 * 24 * 7);
}
