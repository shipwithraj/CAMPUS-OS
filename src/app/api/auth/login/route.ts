import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { COOKIE_NAME, publicUser, sessionToken, verifyPassword } from "@/lib/auth";
import { handler, HttpError, ok, readJson } from "@/lib/http";
import { validator } from "@/lib/validate";

export const POST = handler(async (req) => {
  const v = validator(await readJson(req));
  const email = v.str("email", { required: true, label: "Email" })?.toLowerCase();
  const password = v.str("password", { required: true, label: "Password" });
  v.done();
  const [user] = await db.select().from(users).where(eq(users.email, email!));
  if (!user || !verifyPassword(password!, user.passwordHash)) throw new HttpError(401, "Invalid email or password");
  if (user.suspended) throw new HttpError(403, "Your account is suspended. Contact the administrator.");
  const token = sessionToken(user);
  const res = ok({ token, user: publicUser(user) }, `Welcome back, ${user.name}`);
  res.cookies.set(COOKIE_NAME, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
  return res;
});
