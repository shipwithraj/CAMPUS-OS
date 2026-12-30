import { eq, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { clubs, events, registrations, users } from "@/db/schema";
import { groqChat } from "./ai";

export type Health = "high_demand" | "healthy" | "low" | "at_risk" | "completed" | "low_attendance" | "cancelled";

export const HEALTH_LABEL: Record<Health, string> = {
  high_demand: "🔥 High Demand",
  healthy: "🟢 Healthy",
  low: "🟡 Low Registration",
  at_risk: "🔴 At Risk",
  completed: "✅ Completed",
  low_attendance: "⚠️ Low Attendance",
  cancelled: "Cancelled",
};

export type EventStat = Awaited<ReturnType<typeof loadEventStats>>[number] & {
  fill: number;
  attendanceRate: number | null;
  daysUntil: number;
  isPast: boolean;
  health: Health;
};

const DAY = 86_400_000;

/** Aggregates registered/attended counts per event in a single grouped query. */
export async function loadEventStats(where?: SQL) {
  const q = db
    .select({
      id: events.id,
      title: events.title,
      category: events.category,
      type: events.type,
      venue: events.venue,
      startAt: events.startAt,
      endAt: events.endAt,
      deadline: events.deadline,
      capacity: events.capacity,
      status: events.status,
      featured: events.featured,
      banner: events.banner,
      clubId: events.clubId,
      clubName: clubs.name,
      registered: sql<number>`count(${registrations.id})::int`,
      attended: sql<number>`count(${registrations.id}) filter (where ${registrations.status} = 'attended')::int`,
    })
    .from(events)
    .innerJoin(clubs, eq(clubs.id, events.clubId))
    .leftJoin(registrations, eq(registrations.eventId, events.id))
    .groupBy(events.id, clubs.name)
    .orderBy(events.startAt);
  return where ? q.where(where) : q;
}

/** Event Health classification from fill ratio, days to event and attendance rate. */
export function classify(e: { capacity: number; registered: number; attended: number; startAt: Date; endAt: Date; status: string }, now = Date.now()) {
  const fill = e.capacity ? e.registered / e.capacity : 0;
  const daysUntil = Math.ceil((e.startAt.getTime() - now) / DAY);
  const isPast = e.endAt.getTime() < now;
  const attendanceRate = e.registered ? e.attended / e.registered : null;
  let health: Health;
  if (e.status === "cancelled") health = "cancelled";
  else if (isPast) health = (attendanceRate ?? 0) >= 0.65 ? "completed" : "low_attendance";
  else if (fill >= 0.85) health = "high_demand";
  else if (fill < 0.25 || (fill < 0.4 && daysUntil <= 7)) health = "at_risk";
  else if (fill >= 0.5) health = "healthy";
  else health = "low";
  return { fill, daysUntil, isPast, attendanceRate, health };
}

export async function eventStatsWithHealth(where?: SQL): Promise<EventStat[]> {
  const rows = await loadEventStats(where);
  const now = Date.now();
  return rows.map((r) => ({ ...r, ...classify(r, now) }));
}

const pct = (x: number) => Math.round(x * 100);

export type Insight = { icon: string; tone: "success" | "warning" | "danger" | "info"; title: string; message: string; recommendation?: string; eventId?: number };

/** Department with the most interested, not-yet-registered students for a category. */
async function bestDepartmentFor(eventId: number, category: string) {
  const rows = await db
    .select({ department: users.department, n: sql<number>`count(*)::int` })
    .from(users)
    .where(
      sql`${users.role} = 'student' and ${category} = any(${users.interests}) and not exists (select 1 from ${registrations} r where r.user_id = ${users.id} and r.event_id = ${eventId})`,
    )
    .groupBy(users.department)
    .orderBy(sql`count(*) desc`)
    .limit(1);
  return rows[0] ?? null;
}

/** Builds insight cards; every number is computed from the stats passed in (fresh per request). */
export async function buildInsights(stats: EventStat[]): Promise<Insight[]> {
  const live = stats.filter((s) => !s.isPast && s.status === "published");
  const past = stats.filter((s) => s.isPast && s.status !== "cancelled");
  const catAvg = new Map<string, number>();
  for (const c of new Set(live.map((s) => s.category))) {
    const group = live.filter((s) => s.category === c);
    catAvg.set(c, group.reduce((a, s) => a + s.fill, 0) / group.length);
  }
  const overallAvg = live.length ? live.reduce((a, s) => a + s.fill, 0) / live.length : 0;
  const insights: Insight[] = [];

  for (const s of live.filter((x) => x.health === "high_demand").sort((a, b) => b.fill - a.fill).slice(0, 3)) {
    const avg = catAvg.get(s.category) ?? overallAvg;
    const base = avg === s.fill ? overallAvg : avg;
    const above = base > 0 ? pct((s.fill - base) / base) : 0;
    const extra = Math.max(10, Math.ceil((s.capacity * 0.3) / 10) * 10);
    insights.push({
      icon: "🔥",
      tone: "success",
      eventId: s.id,
      title: s.title,
      message: `${pct(s.fill)}% seats filled (${s.registered}/${s.capacity})${above > 0 ? ` — registration ${above}% above ${avg === s.fill ? "campus" : s.category} average` : ""}.`,
      recommendation: `Increase capacity by ${extra} seats or open a second session.`,
    });
  }
  for (const s of live.filter((x) => x.health === "at_risk").sort((a, b) => a.fill - b.fill).slice(0, 3)) {
    const dept = await bestDepartmentFor(s.id, s.category);
    const deadlineDays = Math.max(0, Math.ceil((s.deadline.getTime() - Date.now()) / DAY));
    insights.push({
      icon: "⚠️",
      tone: "danger",
      eventId: s.id,
      title: s.title,
      message: `Only ${pct(s.fill)}% seats filled (${s.registered}/${s.capacity}); event in ${s.daysUntil} day${s.daysUntil === 1 ? "" : "s"}.`,
      recommendation: `Promote to ${dept ? `${dept.department} students (${dept.n} interested in ${s.category} not yet registered)` : `${s.category} enthusiasts`}; deadline in ${deadlineDays} day${deadlineDays === 1 ? "" : "s"}.`,
    });
  }
  for (const s of live.filter((x) => x.health === "low").slice(0, 2)) {
    insights.push({
      icon: "🟡",
      tone: "warning",
      eventId: s.id,
      title: s.title,
      message: `${pct(s.fill)}% seats filled (${s.registered}/${s.capacity}), below the ${pct(overallAvg)}% campus average.`,
      recommendation: "Feature it on the landing page and send a targeted reminder to matching students.",
    });
  }
  const monthAgo = Date.now() - 30 * DAY;
  const clubTotals = new Map<string, number>();
  for (const s of stats.filter((x) => x.startAt.getTime() >= monthAgo && x.startAt.getTime() <= Date.now() + 30 * DAY))
    clubTotals.set(s.clubName, (clubTotals.get(s.clubName) ?? 0) + s.registered);
  const topClub = [...clubTotals.entries()].sort((a, b) => b[1] - a[1])[0];
  if (topClub && clubTotals.size > 1)
    insights.push({ icon: "📈", tone: "info", title: topClub[0], message: `${topClub[0]} generated the highest participation this month with ${topClub[1]} registrations.` });
  const lowAtt = past.filter((s) => s.health === "low_attendance").sort((a, b) => (a.attendanceRate ?? 0) - (b.attendanceRate ?? 0))[0];
  if (lowAtt)
    insights.push({
      icon: "📉",
      tone: "warning",
      eventId: lowAtt.id,
      title: lowAtt.title,
      message: `Attendance was ${pct(lowAtt.attendanceRate ?? 0)}% (${lowAtt.attended}/${lowAtt.registered} registered students checked in).`,
      recommendation: "Send a reminder 24 hours before and confirm seats 2 days prior to reduce no-shows.",
    });
  const cats = categoryPerformance(stats)[0];
  if (cats) insights.push({ icon: "🏆", tone: "info", title: cats.category, message: `${cats.category} is the most popular category with ${cats.registrations} registrations across ${cats.events} events (avg fill ${cats.avgFill}%).` });
  return insights;
}

export function categoryPerformance(stats: EventStat[]) {
  const map = new Map<string, { category: string; events: number; registrations: number; fillSum: number }>();
  for (const s of stats.filter((x) => x.status !== "cancelled")) {
    const m = map.get(s.category) ?? { category: s.category, events: 0, registrations: 0, fillSum: 0 };
    m.events += 1;
    m.registrations += s.registered;
    m.fillSum += s.fill;
    map.set(s.category, m);
  }
  return [...map.values()]
    .map((m) => ({ category: m.category, events: m.events, registrations: m.registrations, avgFill: pct(m.fillSum / m.events) }))
    .sort((a, b) => b.registrations - a.registrations);
}

function clubPerformance(stats: EventStat[]) {
  const map = new Map<string, { club: string; registrations: number; attended: number; events: number }>();
  for (const s of stats) {
    const m = map.get(s.clubName) ?? { club: s.clubName, registrations: 0, attended: 0, events: 0 };
    m.registrations += s.registered;
    m.attended += s.attended;
    m.events += 1;
    map.set(s.clubName, m);
  }
  return [...map.values()].sort((a, b) => b.registrations - a.registrations);
}

const line = (s: EventStat) =>
  s.isPast
    ? `${s.title} — ${s.attended}/${s.registered} attended (${pct(s.attendanceRate ?? 0)}%)`
    : `${s.title} — ${s.registered}/${s.capacity} seats (${pct(s.fill)}% filled, ${s.daysUntil}d away)`;

/** Rule-based answerer over the analytics data; always cites computed numbers. */
export function ruleAnswer(question: string, stats: EventStat[], insights: Insight[]): string {
  const q = question.toLowerCase();
  const live = stats.filter((s) => !s.isPast && s.status === "published");
  const past = stats.filter((s) => s.isPast);
  if (/risk|danger|fail/.test(q)) {
    const list = live.filter((s) => s.health === "at_risk");
    return list.length ? `🔴 ${list.length} event(s) are at risk:\n${list.map((s) => `• ${line(s)}`).join("\n")}` : "No upcoming events are currently at risk. 🎉";
  }
  if (/low|poor|worst|weak|under/.test(q)) {
    const list = [...live].sort((a, b) => a.fill - b.fill).slice(0, 5);
    const pastLow = [...past].sort((a, b) => (a.attendanceRate ?? 0) - (b.attendanceRate ?? 0)).slice(0, 2);
    return `Lowest-performing upcoming events:\n${list.map((s) => `• ${line(s)}`).join("\n")}${pastLow.length ? `\n\nLowest attendance among past events:\n${pastLow.map((s) => `• ${line(s)}`).join("\n")}` : ""}`;
  }
  if (/categor|topic|domain/.test(q)) {
    const cats = categoryPerformance(stats).slice(0, 5);
    return `Most popular categories:\n${cats.map((c, i) => `${i + 1}. ${c.category} — ${c.registrations} registrations across ${c.events} events (avg fill ${c.avgFill}%)`).join("\n")}`;
  }
  if (/club|organi[sz]er/.test(q)) {
    const cl = clubPerformance(stats).slice(0, 5);
    return `Top clubs by participation:\n${cl.map((c, i) => `${i + 1}. ${c.club} — ${c.registrations} registrations, ${c.attended} attended across ${c.events} events`).join("\n")}`;
  }
  if (/improv|suggest|recommend|should|tip|boost/.test(q)) {
    const recs = insights.filter((i) => i.recommendation).slice(0, 5);
    return recs.length ? `Concrete suggestions:\n${recs.map((i) => `• ${i.title}: ${i.recommendation} (${i.message})`).join("\n")}` : "All events are performing within healthy ranges right now.";
  }
  if (/well|best|top|popular|perform|high/.test(q)) {
    const list = [...live].sort((a, b) => b.fill - a.fill).slice(0, 5);
    const pastTop = [...past].sort((a, b) => (b.attendanceRate ?? 0) - (a.attendanceRate ?? 0)).slice(0, 2);
    return `Best-performing upcoming events:\n${list.map((s) => `• ${line(s)}`).join("\n")}${pastTop.length ? `\n\nBest attendance among past events:\n${pastTop.map((s) => `• ${line(s)}`).join("\n")}` : ""}`;
  }
  const totalReg = stats.reduce((a, s) => a + s.registered, 0);
  const counts = live.reduce<Record<string, number>>((a, s) => ({ ...a, [s.health]: (a[s.health] ?? 0) + 1 }), {});
  return `Snapshot: ${stats.length} events, ${totalReg} registrations. Upcoming health — 🔥 ${counts.high_demand ?? 0} high demand, 🟢 ${counts.healthy ?? 0} healthy, 🟡 ${counts.low ?? 0} low, 🔴 ${counts.at_risk ?? 0} at risk. Try asking: "Which events are at risk?", "Top clubs?", "Most popular categories?" or "How can we improve?"`;
}

/** Ask-the-AI: Groq answers grounded in computed analytics when available, otherwise rule-based. */
export async function askAI(question: string, stats: EventStat[]) {
  const insights = await buildInsights(stats);
  const fallback = ruleAnswer(question, stats, insights);
  const context = {
    events: stats.map((s) => ({
      title: s.title,
      club: s.clubName,
      category: s.category,
      status: s.isPast ? "past" : "upcoming",
      registered: s.registered,
      capacity: s.capacity,
      fillPct: pct(s.fill),
      attended: s.attended,
      attendancePct: s.attendanceRate === null ? null : pct(s.attendanceRate),
      health: HEALTH_LABEL[s.health],
      daysUntil: s.daysUntil,
    })),
    categories: categoryPerformance(stats),
    clubs: clubPerformance(stats),
  };
  const ai = await groqChat(
    "You are CampusOS Event Intelligence. Answer ONLY from the JSON analytics provided. Always cite exact numbers (registrations, capacity, percentages). Be concise: max 8 short lines, use bullet points. Never invent events or numbers.",
    `Analytics JSON:\n${JSON.stringify(context)}\n\nRule-engine draft answer:\n${fallback}\n\nQuestion: ${question}`,
    500,
  );
  return { answer: ai ?? fallback, source: ai ? "groq" : "rules" };
}
