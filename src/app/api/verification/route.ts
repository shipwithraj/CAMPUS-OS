import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { users, verificationRequests } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handler, HttpError, ok, readJson } from "@/lib/http";
import { validator } from "@/lib/validate";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  const user = await requireUser(req, ["student"]);
  const history = await db.select().from(verificationRequests).where(eq(verificationRequests.userId, user.id)).orderBy(desc(verificationRequests.createdAt));
  return ok({ status: user.verificationStatus, rollNo: user.rollNo, history });
});

export const POST = handler(async (req) => {
  const user = await requireUser(req, ["student"]);
  const v = validator(await readJson(req));
  const rollNo = v.str("rollNo", { required: true, pattern: /^\d{12}$/, patternMsg: "Roll number must be 12 digits (e.g. 220160116001)", label: "Roll number" });
  v.done();
  if (user.verificationStatus === "approved") throw new HttpError(409, "Your account is already verified");
  const [pending] = await db.select().from(verificationRequests).where(and(eq(verificationRequests.userId, user.id), eq(verificationRequests.status, "pending")));
  if (pending) throw new HttpError(409, "You already have a pending verification request");
  const [row] = await db.insert(verificationRequests).values({ userId: user.id, rollNo: rollNo! }).returning();
  await db.update(users).set({ verificationStatus: "pending", rollNo }).where(eq(users.id, user.id));
  return ok(row, "Verification request submitted", 201);
});
