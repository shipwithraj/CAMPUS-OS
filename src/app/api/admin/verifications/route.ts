import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { users, verificationRequests } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handler, HttpError, ok, readJson } from "@/lib/http";
import { notify } from "@/services/notification";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  await requireUser(req, ["admin"]);
  const rows = await db
    .select({ id: verificationRequests.id, rollNo: verificationRequests.rollNo, status: verificationRequests.status, createdAt: verificationRequests.createdAt, reviewedAt: verificationRequests.reviewedAt, userId: users.id, name: users.name, email: users.email, department: users.department, semester: users.semester, profileRoll: users.rollNo })
    .from(verificationRequests)
    .innerJoin(users, eq(users.id, verificationRequests.userId))
    .orderBy(desc(verificationRequests.createdAt));
  return ok(rows);
});

export const PATCH = handler(async (req) => {
  await requireUser(req, ["admin"]);
  const body = await readJson(req);
  const status = String(body.status);
  if (!["approved", "rejected"].includes(status)) throw new HttpError(422, "Status must be approved or rejected");
  const [row] = await db.update(verificationRequests).set({ status, reviewedAt: new Date() }).where(eq(verificationRequests.id, Number(body.id))).returning();
  if (!row) throw new HttpError(404, "Request not found");
  await db.update(users).set({ verificationStatus: status }).where(eq(users.id, row.userId));
  await notify(row.userId, { type: "verification", title: `Verification ${status}`, message: status === "approved" ? `Your roll number ${row.rollNo} has been verified.` : `Your verification for ${row.rollNo} was rejected. Please check your roll number and resubmit.`, link: "/verification" });
  return ok(row, `Request ${status}`);
});
