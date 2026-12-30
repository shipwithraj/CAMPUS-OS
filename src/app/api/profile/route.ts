import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { publicUser, requireUser } from "@/lib/auth";
import { handler, ok, readJson } from "@/lib/http";
import { CATEGORIES, DEPARTMENTS } from "@/lib/taxonomy";
import { validator } from "@/lib/validate";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => ok(publicUser(await requireUser(req))));

export const PUT = handler(async (req) => {
  const user = await requireUser(req);
  const v = validator(await readJson(req));
  const name = v.str("name", { required: true, min: 2, max: 80, label: "Name" });
  const rollNo = v.str("rollNo", { pattern: /^\d{12}$/, patternMsg: "Roll number must be 12 digits (e.g. 220160116001)" });
  const department = v.str("department");
  const semester = v.int("semester", { min: 1, max: 8, label: "Semester" });
  const phone = v.str("phone", { pattern: /^[6-9]\d{9}$/, patternMsg: "Enter a valid 10-digit Indian mobile number" });
  const interests = v.arr("interests");
  const bio = v.str("bio", { max: 300, label: "Bio" });
  if (department && !(DEPARTMENTS as readonly string[]).includes(department)) v.fail("department", "Choose a valid department");
  if (interests?.some((i) => !(CATEGORIES as readonly string[]).includes(i))) v.fail("interests", "Choose interests from the list");
  if (user.role === "student" && interests && interests.length === 0) v.fail("interests", "Pick at least one interest");
  v.done();
  const [updated] = await db
    .update(users)
    .set({ name, rollNo: rollNo ?? null, department: department ?? null, semester: semester ?? null, phone: phone ?? null, interests: interests ?? user.interests, bio: bio ?? null })
    .where(eq(users.id, user.id))
    .returning();
  return ok(publicUser(updated), "Profile saved");
});
