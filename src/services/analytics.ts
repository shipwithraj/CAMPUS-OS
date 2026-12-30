import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { certificates, clubs, events, notifications, registrations, users } from "@/db/schema";
import type { SessionUser } from "@/lib/auth";
import { rankOf } from "./points";
import { buildInsights, categoryPerformance, eventStatsWithHealth } from "./intelligence";

const n = sql<number>`count(*)::int`;

/** Platform totals via aggregation (used by admin overview and landing page). */
export async function platformTotals() {
  const [[ev], [st], [cl], [rg], [ce]] = await Promise.all([
    db
      .select({
        total: n,
        active: sql<number>`count(*) filter (where ${events.status} = 'published' and ${events.endAt} >= now())::int`,
      })
      .from(events),
    db.select({ total: n }).from(users).where(eq(users.role, "student")),
    db.select({ total: n }).from(clubs).where(eq(clubs.approved, true)),
    db
      .select({
        total: n,
        attended: sql<number>`count(*) filter (where ${registrations.status} = 'attended')::int`,
        pastRegistered: sql<number>`count(*) filter (where ${events.endAt} < now())::int`,
        pastAttended: sql<number>`count(*) filter (where ${events.endAt} < now() and ${registrations.status} = 'attended')::int`,
      })
      .from(registrations)
      .innerJoin(events, eq(events.id, registrations.eventId)),
    db.select({ total: n }).from(certificates),
  ]);
  return {
    totalEvents: ev.total,
    activeEvents: ev.active,
    totalStudents: st.total,
    totalClubs: cl.total,
    totalRegistrations: rg.total,
    totalAttendance: rg.attended,
    attendanceRate: rg.pastRegistered ? Math.round((rg.pastAttended / rg.pastRegistered) * 100) : 0,
    certificatesIssued: ce.total,
  };
}

/** Admin charts — all derived from registrations/events via SQL grouping. */
export async function adminCharts() {
  const since = sql`now() - interval '12 weeks'`;
  const [regWeekly, attWeekly, monthly, topClubs, stats] = await Promise.all([
    db.execute(sql`select to_char(date_trunc('week', created_at), 'DD Mon') as label, count(*)::int as value
      from registrations where created_at >= ${since} group by date_trunc('week', created_at) order by date_trunc('week', created_at)`),
    db.execute(sql`select to_char(date_trunc('week', attended_at), 'DD Mon') as label, count(*)::int as value
      from registrations where attended_at >= ${since} group by date_trunc('week', attended_at) order by date_trunc('week', attended_at)`),
    db.execute(sql`select to_char(m, 'Mon YY') as label,
        (select count(*)::int from registrations r where date_trunc('month', r.created_at) = m) as registrations,
        (select count(*)::int from registrations r where date_trunc('month', r.attended_at) = m) as attended
      from generate_series(date_trunc('month', now()) - interval '3 months', date_trunc('month', now()), interval '1 month') m order by m`),
    db
      .select({ name: clubs.name, value: sql<number>`count(${registrations.id})::int` })
      .from(clubs)
      .leftJoin(events, eq(events.clubId, clubs.id))
      .leftJoin(registrations, eq(registrations.eventId, events.id))
      .groupBy(clubs.id)
      .orderBy(desc(sql`count(${registrations.id})`))
      .limit(8),
    eventStatsWithHealth(),
  ]);
  return {
    registrationTrend: regWeekly.rows,
    attendanceTrend: attWeekly.rows,
    monthlyParticipation: monthly.rows,
    byCategory: categoryPerformance(stats).map((c) => ({ name: c.category, value: c.events, registrations: c.registrations })),
    topEvents: [...stats].sort((a, b) => b.registered - a.registered).slice(0, 8).map((s) => ({ name: s.title, value: s.registered, capacity: s.capacity })),
    topClubs,
    stats,
  };
}

/** Campus-wide insights + health distribution. */
export async function campusInsights(clubId?: number) {
  const stats = await eventStatsWithHealth(clubId ? eq(events.clubId, clubId) : undefined);
  const insights = await buildInsights(stats);
  const distribution = stats.reduce<Record<string, number>>((a, s) => ({ ...a, [s.health]: (a[s.health] ?? 0) + 1 }), {});
  return { stats, insights, distribution };
}

/** Club KPIs computed from that club's events. */
export async function clubDashboard(clubId: number) {
  const { stats, insights, distribution } = await campusInsights(clubId);
  const past = stats.filter((s) => s.isPast && s.registered > 0);
  const [pts] = await db
    .select({ total: sql<number>`coalesce(sum(points_ledger.points), 0)::int` })
    .from(sql`points_ledger`)
    .innerJoin(events, sql`${events.id} = points_ledger.event_id`)
    .where(eq(events.clubId, clubId));
  const [club] = await db.select().from(clubs).where(eq(clubs.id, clubId));
  return {
    club,
    kpis: {
      totalEvents: stats.length,
      upcomingEvents: stats.filter((s) => !s.isPast).length,
      totalRegistrations: stats.reduce((a, s) => a + s.registered, 0),
      avgAttendance: past.length ? Math.round((past.reduce((a, s) => a + (s.attendanceRate ?? 0), 0) / past.length) * 100) : 0,
      pointsEarned: pts?.total ?? 0,
      totalAttended: stats.reduce((a, s) => a + s.attended, 0),
    },
    stats,
    insights,
    distribution,
  };
}

/** Student dashboard numbers straight from that student's registrations. */
export async function studentDashboard(user: SessionUser) {
  const [[agg], [certs], [unread], upcoming] = await Promise.all([
    db
      .select({
        registered: n,
        attended: sql<number>`count(*) filter (where ${registrations.status} = 'attended')::int`,
        pastRegistered: sql<number>`count(*) filter (where ${events.endAt} < now())::int`,
        pastAttended: sql<number>`count(*) filter (where ${events.endAt} < now() and ${registrations.status} = 'attended')::int`,
        upcoming: sql<number>`count(*) filter (where ${events.endAt} >= now())::int`,
      })
      .from(registrations)
      .innerJoin(events, eq(events.id, registrations.eventId))
      .where(eq(registrations.userId, user.id)),
    db.select({ total: n }).from(certificates).where(eq(certificates.userId, user.id)),
    db.select({ total: n }).from(notifications).where(and(eq(notifications.userId, user.id), eq(notifications.read, false))),
    db
      .select({ id: events.id, title: events.title, startAt: events.startAt, venue: events.venue, category: events.category, code: registrations.code })
      .from(registrations)
      .innerJoin(events, eq(events.id, registrations.eventId))
      .where(and(eq(registrations.userId, user.id), gte(events.endAt, new Date())))
      .orderBy(events.startAt)
      .limit(5),
  ]);
  return {
    stats: {
      registered: agg.registered,
      attended: agg.attended,
      upcoming: agg.upcoming,
      attendanceRate: agg.pastRegistered ? Math.round((agg.pastAttended / agg.pastRegistered) * 100) : 0,
      points: user.points,
      rank: await rankOf(user.points),
      certificates: certs.total,
      unread: unread.total,
    },
    upcoming,
  };
}
