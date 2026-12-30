import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { COOKIE_NAME, hashPassword, publicUser, sessionToken } from "@/lib/auth";
import { handler, HttpError, ok, readJson } from "@/lib/http";
import { DEPARTMENTS } from "@/lib/taxonomy";
import { validator } from "@/lib/validate";

export const POST = handler(async (req) => {
  const v = validator(await readJson(req));
  const name = v.str("name", { required: true, min: 2, max: 80, label: "Name" });
  const email = v.str("email", { required: true, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, patternMsg: "Enter a valid email", label: "Email" })?.toLowerCase();
  const password = v.str("password", { required: true, min: 8, max: 72, label: "Password" });
  const department = v.str("department");
  const rollNo = v.str("rollNo", { pattern: /^\d{12}$/, patternMsg: "Roll number must be 12 digits" });
  const interests = v.arr("interests") ?? [];
  if (department && !(DEPARTMENTS as readonly string[]).includes(department)) v.fail("department", "Choose a valid department");
  v.done();
  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, email!));
  if (exists) throw new HttpError(409, "An account with this email already exists");
  const [user] = await db
    .insert(users)
    .values({ name: name!, email: email!, passwordHash: hashPassword(password!), role: "student", department, rollNo, interests })
    .returning();
  const token = sessionToken(user);
  const res = ok({ token, user: publicUser(user) }, "Account created", 201);
  res.cookies.set(COOKIE_NAME, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
  return res;
});
