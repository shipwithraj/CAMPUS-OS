import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { clubs, notifications } from "@/db/schema";
import { publicUser, requireUser } from "@/lib/auth";
import { handler, ok } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  const user = await requireUser(req);
  const [[unread], club] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(notifications).where(and(eq(notifications.userId, user.id), eq(notifications.read, false))),
    user.clubId ? db.select().from(clubs).where(eq(clubs.id, user.clubId)).then((r) => r[0] ?? null) : Promise.resolve(null),
  ]);
  return ok({ user: publicUser(user), unread: unread.n, club });
});
