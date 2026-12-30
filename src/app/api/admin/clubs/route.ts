import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { clubs, events, registrations } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handler, HttpError, ok, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  await requireUser(req, ["admin"]);
  const rows = await db
    .select({
      id: clubs.id, name: clubs.name, description: clubs.description, coordinator: clubs.coordinator, focus: clubs.focus, approved: clubs.approved,
      events: sql<number>`count(distinct ${events.id})::int`,
      registrations: sql<number>`count(${registrations.id})::int`,
      attended: sql<number>`count(${registrations.id}) filter (where ${registrations.status} = 'attended')::int`,
    })
    .from(clubs)
    .leftJoin(events, eq(events.clubId, clubs.id))
    .leftJoin(registrations, eq(registrations.eventId, events.id))
    .groupBy(clubs.id)
    .orderBy(sql`count(${registrations.id}) desc`);
  return ok(rows);
});

export const PATCH = handler(async (req) => {
  await requireUser(req, ["admin"]);
  const body = await readJson(req);
  const [row] = await db.update(clubs).set({ approved: Boolean(body.approved) }).where(eq(clubs.id, Number(body.id))).returning();
  if (!row) throw new HttpError(404, "Club not found");
  return ok(row, row.approved ? "Club approved" : "Club approval revoked");
});
