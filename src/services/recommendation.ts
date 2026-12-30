import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db";
import { events, registrations, users } from "@/db/schema";
import type { SessionUser } from "@/lib/auth";
import { groqChat } from "./ai";
import { eventStatsWithHealth } from "./intelligence";

const DAY = 86_400_000;

export type Recommendation = Awaited<ReturnType<typeof recommendFor>>["items"][number];

/**
 * Deterministic recommendation engine.
 * raw = interest(40) + category affinity(25) + popularity(15) + department affinity(10) + urgency(10)
 * matchScore = 50 + raw * 0.49 (range 50–99). Reasons are built only from contributing signals.
 */
export async function recommendFor(user: SessionUser, limit = 6) {
  const now = Date.now();
  const upcoming = (await eventStatsWithHealth(and(eq(events.status, "published"), gt(events.deadline, new Date())))).filter(
    (e) => e.registered < e.capacity,
  );
  const history = await db
    .select({ eventId: registrations.eventId, category: events.category, status: registrations.status })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .where(eq(registrations.userId, user.id));
  const mine = new Set(history.map((h) => h.eventId));
  const affinity = new Map<string, { total: number; attended: number }>();
  for (const h of history) {
    const a = affinity.get(h.category) ?? { total: 0, attended: 0 };
    a.total += 1;
    if (h.status === "attended") a.attended += 1;
    affinity.set(h.category, a);
  }
  const candidates = upcoming.filter((e) => !mine.has(e.id));
  const ids = candidates.map((c) => c.id);
  const deptShare = new Map<number, number>();
  if (user.department && ids.length) {
    const rows = await db
      .select({
        eventId: registrations.eventId,
        total: sql<number>`count(*)::int`,
        same: sql<number>`count(*) filter (where ${users.department} = ${user.department})::int`,
      })
      .from(registrations)
      .innerJoin(users, eq(users.id, registrations.userId))
      .where(sql`${registrations.eventId} in (${sql.join(ids.map((i) => sql`${i}`), sql`, `)})`)
      .groupBy(registrations.eventId);
    for (const r of rows) deptShare.set(r.eventId, r.total ? r.same / r.total : 0);
  }
  const interests = user.interests.map((i) => i.toLowerCase());

  const scored = candidates.map((e) => {
    const reasons: string[] = [];
    let raw = 0;
    const tagHit = e.category && interests.includes(e.category.toLowerCase());
    if (tagHit) {
      raw += 40;
      reasons.push(`Matches your ${e.category} interest`);
    }
    const aff = affinity.get(e.category);
    if (aff) {
      raw += 25 * Math.min(1, aff.total / 2);
      reasons.push(
        aff.attended
          ? `Similar to ${aff.attended} ${e.category} event${aff.attended > 1 ? "s" : ""} you attended`
          : `Similar to events you registered for`,
      );
    }
    raw += 15 * Math.min(1, e.fill);
    if (e.fill >= 0.6) reasons.push(`Popular — ${Math.round(e.fill * 100)}% of seats already filled`);
    const share = deptShare.get(e.id) ?? 0;
    raw += 10 * Math.min(1, share / 0.35);
    if (share >= 0.25 && user.department) reasons.push(`Popular among ${user.department} students (${Math.round(share * 100)}% of registrants)`);
    const days = (e.deadline.getTime() - now) / DAY;
    if (days <= 2) raw += 10;
    else if (days <= 7) raw += 6;
    else if (days <= 14) raw += 3;
    if (days <= 7) {
      const d = Math.ceil(days);
      reasons.push(days < 1 ? "Registration closes today" : d === 1 ? "Registration closes tomorrow" : `Registration closes in ${d} days`);
    }
    if (reasons.length < 2) reasons.push(`${e.capacity - e.registered} seats left · ${e.venue}`);
    return {
      id: e.id,
      title: e.title,
      category: e.category,
      type: e.type,
      venue: e.venue,
      startAt: e.startAt,
      deadline: e.deadline,
      capacity: e.capacity,
      registered: e.registered,
      clubName: e.clubName,
      health: e.health,
      banner: e.banner,
      matchScore: Math.round(50 + Math.min(100, raw) * 0.49),
      reasons: reasons.slice(0, 4),
    };
  });
  const items = scored.sort((a, b) => b.matchScore - a.matchScore || a.startAt.getTime() - b.startAt.getTime()).slice(0, limit);

  let summary: string | null = null;
  if (items.length) {
    summary = await groqChat(
      "You write one friendly sentence (max 30 words) explaining event recommendations to a college student. Use only the facts provided.",
      `Student interests: ${user.interests.join(", ")}. Top picks: ${items
        .slice(0, 3)
        .map((i) => `${i.title} (${i.matchScore}% — ${i.reasons.join("; ")})`)
        .join(" | ")}`,
      80,
    );
  }
  return { items, summary, engine: summary ? "deterministic+groq" : "deterministic" };
}
