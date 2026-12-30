import { desc, eq, ilike, or, and, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { users, type Role } from "@/db/schema";
import { publicUser, requireUser } from "@/lib/auth";
import { handler, HttpError, ok, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  await requireUser(req, ["admin"]);
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim();
  const role = url.searchParams.get("role");
  const filters: SQL[] = [];
  if (q) filters.push(or(ilike(users.name, `%${q}%`), ilike(users.email, `%${q}%`), ilike(users.rollNo, `%${q}%`))!);
  if (role) filters.push(eq(users.role, role as Role));
  const rows = await db.select().from(users).where(filters.length ? and(...filters) : undefined).orderBy(desc(users.points)).limit(300);
  return ok(rows.map(publicUser));
});

export const PATCH = handler(async (req) => {
  const admin = await requireUser(req, ["admin"]);
  const body = await readJson(req);
  const id = Number(body.id);
  if (!Number.isInteger(id)) throw new HttpError(400, "Invalid user id");
  if (id === admin.id) throw new HttpError(400, "You cannot modify your own admin account");
  const patch: Partial<typeof users.$inferInsert> = {};
  if (body.role !== undefined) {
    if (!["student", "club", "admin"].includes(String(body.role))) throw new HttpError(422, "Invalid role");
    patch.role = body.role as Role;
  }
  if (body.suspended !== undefined) patch.suspended = Boolean(body.suspended);
  if (!Object.keys(patch).length) throw new HttpError(422, "Nothing to update");
  const [row] = await db.update(users).set(patch).where(eq(users.id, id)).returning();
  if (!row) throw new HttpError(404, "User not found");
  return ok(publicUser(row), "User updated");
});
