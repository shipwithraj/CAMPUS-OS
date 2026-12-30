import { and, eq, gte, ilike, lt, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { clubs, events, registrations } from "@/db/schema";
import { getSession, requireUser } from "@/lib/auth";
import { handler, HttpError, ok, readJson } from "@/lib/http";
import { eventStatsWithHealth } from "@/services/intelligence";
import { parseEventInput } from "./input";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim();
  const club = url.searchParams.get("club");
  const category = url.searchParams.get("category");
  const interest = url.searchParams.get("interest");
  const status = url.searchParams.get("status") ?? "upcoming";
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const filters: SQL[] = [eq(events.status, "published")];
  if (q) filters.push(or(ilike(events.title, `%${q}%`), ilike(events.description, `%${q}%`), ilike(events.venue, `%${q}%`))!);
  if (club) filters.push(eq(events.clubId, Number(club)));
  if (category) filters.push(eq(events.category, category));
  if (interest) filters.push(sql`${interest} = any(${events.tags})`);
  if (status === "upcoming") filters.push(gte(events.endAt, new Date()));
  if (status === "past") filters.push(lt(events.endAt, new Date()));
  if (from) filters.push(gte(events.startAt, new Date(from)));
  if (to) filters.push(lt(events.startAt, new Date(new Date(to).getTime() + 86_400_000)));
  const [items, clubList, session] = await Promise.all([
    eventStatsWithHealth(and(...filters)),
    db.select({ id: clubs.id, name: clubs.name }).from(clubs).orderBy(clubs.name),
    getSession(req),
  ]);
  let registeredIds: number[] = [];
  if (session) registeredIds = (await db.select({ id: registrations.eventId }).from(registrations).where(eq(registrations.userId, session.id))).map((r) => r.id);
  if (status === "past") items.reverse();
  return ok({ items, clubs: clubList, registeredIds });
});

export const POST = handler(async (req) => {
  const user = await requireUser(req, ["club", "admin"]);
  const body = await readJson(req);
  const input = parseEventInput(body, true);
  const clubId = user.role === "club" ? user.clubId : Number(body.clubId);
  if (!clubId) throw new HttpError(400, "A club is required to create events");
  const [ev] = await db.insert(events).values({ ...input, clubId } as typeof events.$inferInsert).returning();
  return ok(ev, "Event created", 201);
});
