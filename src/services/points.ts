import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { pointsLedger, users } from "@/db/schema";
import { POINTS } from "@/lib/taxonomy";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Appends to the points ledger and increments the cached total on the user. */
export async function awardPoints(tx: Tx, userId: number, points: number, reason: string, eventId?: number) {
  await tx.insert(pointsLedger).values({ userId, points, reason, eventId });
  await tx.update(users).set({ points: sql`${users.points} + ${points}` }).where(eq(users.id, userId));
}

/** Points earned for a verified attendance, based on event type and volunteer flag. */
export function attendancePoints(eventType: string, volunteer: boolean) {
  const parts: { points: number; reason: string }[] = [{ points: POINTS.attend, reason: "Attended event" }];
  if (eventType === "Workshop") parts.push({ points: POINTS.workshop, reason: "Workshop completion bonus" });
  if (volunteer) parts.push({ points: POINTS.volunteer, reason: "Volunteer bonus" });
  return parts;
}

/** Rank = 1 + number of students with strictly more points. */
export async function rankOf(points: number) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(users)
    .where(sql`${users.role} = 'student' and ${users.points} > ${points}`);
  return (row?.n ?? 0) + 1;
}
