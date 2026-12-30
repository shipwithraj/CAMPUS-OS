import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { registrations, users } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { handler, ok } from "@/lib/http";
import { rankOf } from "@/services/points";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      department: users.department,
      semester: users.semester,
      points: users.points,
      attended: sql<number>`(select count(*)::int from ${registrations} r where r.user_id = ${users.id} and r.status = 'attended')`,
    })
    .from(users)
    .where(eq(users.role, "student"))
    .orderBy(desc(users.points), users.name)
    .limit(50);
  const session = await getSession(req);
  const me = session?.role === "student" ? { id: session.id, points: session.points, rank: await rankOf(session.points) } : null;
  let prev = -1;
  let rank = 0;
  const items = rows.map((r, i) => {
    if (r.points !== prev) rank = i + 1;
    prev = r.points;
    return { ...r, rank };
  });
  return ok({ items, me });
});
