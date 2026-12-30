import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { clubs, events, registrations } from "@/db/schema";
import { getSession, requireUser } from "@/lib/auth";
import { handler, HttpError, ok, readJson, toInt } from "@/lib/http";
import { classify, eventStatsWithHealth } from "@/services/intelligence";
import { passToken } from "@/services/registration";
import { parseEventInput } from "../input";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (req, { params }: Ctx) => {
  const id = toInt((await params).id, "event id");
  const [[ev], [stat], session] = await Promise.all([
    db.select({ event: events, club: clubs }).from(events).innerJoin(clubs, eq(clubs.id, events.clubId)).where(eq(events.id, id)),
    eventStatsWithHealth(eq(events.id, id)),
    getSession(req),
  ]);
  if (!ev || !stat) throw new HttpError(404, "Event not found");
  let myRegistration = null;
  if (session) {
    const [reg] = await db.select().from(registrations).where(and(eq(registrations.eventId, id), eq(registrations.userId, session.id)));
    if (reg) myRegistration = { ...reg, passToken: passToken(reg, ev.event.endAt) };
  }
  const canManage = !!session && (session.role === "admin" || (session.role === "club" && session.clubId === ev.event.clubId));
  return ok({ ...ev.event, club: ev.club, registered: stat.registered, attended: stat.attended, ...classify(stat), myRegistration, canManage });
});

export const PUT = handler(async (req, { params }: Ctx) => {
  const user = await requireUser(req, ["club", "admin"]);
  const id = toInt((await params).id, "event id");
  const [ev] = await db.select().from(events).where(eq(events.id, id));
  if (!ev) throw new HttpError(404, "Event not found");
  if (user.role === "club" && ev.clubId !== user.clubId) throw new HttpError(403, "You can only edit your club's events");
  const input = parseEventInput(await readJson(req), false);
  const [updated] = await db.update(events).set(input).where(eq(events.id, id)).returning();
  return ok(updated, "Event updated");
});
