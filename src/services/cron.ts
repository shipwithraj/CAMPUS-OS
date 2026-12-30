import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { events, registrations, users } from "@/db/schema";
import { fmtTime } from "./registration";
import { notify, templates } from "./notification";

const HOUR = 3_600_000;

/** Tomorrow reminders for registered students + 2-hour deadline alerts for interested students. */
export async function runReminderJob() {
  const now = Date.now();
  const soon = await db
    .select({ id: events.id, title: events.title, startAt: events.startAt, venue: events.venue })
    .from(events)
    .where(and(eq(events.status, "published"), gt(events.startAt, new Date(now)), lt(events.startAt, new Date(now + 24 * HOUR))));
  let sent = 0;
  for (const ev of soon) {
    const regs = await db.select({ userId: registrations.userId }).from(registrations).where(eq(registrations.eventId, ev.id));
    for (const r of regs) {
      const row = await notify(r.userId, {
        type: "reminder",
        title: "Event tomorrow",
        message: templates.tomorrow(ev.title, fmtTime(ev.startAt), ev.venue),
        link: `/events/${ev.id}`,
        dedupeKey: `reminder:${ev.id}:${r.userId}`,
      });
      if (row) sent++;
    }
  }
  const closing = await db
    .select({ id: events.id, title: events.title, category: events.category })
    .from(events)
    .where(and(eq(events.status, "published"), gt(events.deadline, new Date(now)), lt(events.deadline, new Date(now + 2 * HOUR))));
  for (const ev of closing) {
    const targets = await db
      .select({ id: users.id })
      .from(users)
      .where(sql`${users.role} = 'student' and ${ev.category} = any(${users.interests}) and not exists (select 1 from ${registrations} r where r.user_id = ${users.id} and r.event_id = ${ev.id})`)
      .limit(200);
    for (const t of targets) {
      const row = await notify(t.id, { type: "deadline", title: "Registration closing", message: templates.closing(ev.title), link: `/events/${ev.id}`, dedupeKey: `deadline:${ev.id}:${t.id}` });
      if (row) sent++;
    }
  }
  return sent;
}

const g = globalThis as typeof globalThis & { __campusCron?: NodeJS.Timeout };

/** In-process scheduler (node-cron equivalent): runs every 15 minutes. */
export function startCron() {
  if (g.__campusCron) return;
  const tick = () =>
    runReminderJob()
      .then((n) => n && console.log(`[cron] reminder job sent ${n} notifications`))
      .catch((e) => console.error("[cron] reminder job failed", e));
  setTimeout(tick, 30_000);
  g.__campusCron = setInterval(tick, 15 * 60_000);
}
