import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { events, registrations, users } from "@/db/schema";
import { signToken, verifyToken, type SessionUser } from "@/lib/auth";
import { publish } from "@/lib/bus";
import { HttpError } from "@/lib/http";
import { POINTS } from "@/lib/taxonomy";
import { issueCertificate, newPassCode } from "./certificate";
import { notify, templates } from "./notification";
import { attendancePoints, awardPoints } from "./points";

export const fmtTime = (d: Date) =>
  d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

async function counts(eventId: number) {
  const [row] = await db
    .select({
      registered: sql<number>`count(*)::int`,
      attended: sql<number>`count(*) filter (where ${registrations.status} = 'attended')::int`,
    })
    .from(registrations)
    .where(eq(registrations.eventId, eventId));
  return row ?? { registered: 0, attended: 0 };
}

/** Registers a student with row-level locking so capacity can never be exceeded. */
export async function registerForEvent(user: SessionUser, eventId: number, volunteer = false) {
  const result = await db.transaction(async (tx) => {
    const [ev] = await tx.select().from(events).where(eq(events.id, eventId)).for("update");
    if (!ev) throw new HttpError(404, "Event not found");
    if (ev.status !== "published") throw new HttpError(400, "This event is not open for registration");
    if (ev.deadline.getTime() < Date.now()) throw new HttpError(400, "Registration for this event is closed");
    const [existing] = await tx
      .select({ id: registrations.id })
      .from(registrations)
      .where(and(eq(registrations.eventId, eventId), eq(registrations.userId, user.id)));
    if (existing) throw new HttpError(409, "You are already registered for this event");
    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(registrations)
      .where(eq(registrations.eventId, eventId));
    if (n >= ev.capacity)
      throw new HttpError(409, `Event is full — all ${ev.capacity} seats are taken. You're on the overflow list; seats reopen live if someone cancels.`);
    const [reg] = await tx.insert(registrations).values({ userId: user.id, eventId, code: newPassCode(), volunteer }).returning();
    await awardPoints(tx, user.id, POINTS.register, "Registered for event", eventId);
    return { reg, ev, registered: n + 1 };
  });
  publish({
    type: "registration:new",
    data: { eventId, registered: result.registered, capacity: result.ev.capacity, clubId: result.ev.clubId },
  });
  void notify(
    user.id,
    { type: "registration", title: "Registration confirmed", message: templates.registered(result.ev.title), link: `/events/${eventId}` },
    user.email,
  );
  return { registration: result.reg, registered: result.registered, capacity: result.ev.capacity };
}

/** Signed QR payload {registrationId, eventId, userId, exp}. */
export function passToken(reg: { id: number; eventId: number; userId: number }, eventEnd: Date) {
  const ttl = Math.max(3600, Math.floor((eventEnd.getTime() - Date.now()) / 1000) + 86400);
  return signToken({ typ: "pass", rid: reg.id, eid: reg.eventId, uid: reg.userId }, ttl);
}

/** Validates a QR token or human pass code and marks attendance, awarding points + certificate. */
export async function scanAttendance(organizer: SessionUser, input: string, expectedEventId?: number) {
  const value = input.trim();
  if (!value) throw new HttpError(400, "Scan or enter a pass code");
  let regId: number | null = null;
  if (value.includes(".")) {
    const payload = verifyToken<{ typ: string; rid: number }>(value);
    if (!payload || payload.typ !== "pass") throw new HttpError(400, "Invalid or expired QR pass");
    regId = Number(payload.rid);
  } else {
    const code = value.toUpperCase();
    if (!/^CE-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) throw new HttpError(400, "Invalid pass code format");
    const [found] = await db.select({ id: registrations.id }).from(registrations).where(eq(registrations.code, code));
    if (!found) throw new HttpError(404, "No registration found for this pass code");
    regId = found.id;
  }
  const [row] = await db
    .select({ reg: registrations, ev: events, student: users })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .innerJoin(users, eq(users.id, registrations.userId))
    .where(eq(registrations.id, regId));
  if (!row) throw new HttpError(404, "Registration not found");
  const { reg, ev, student } = row;
  if (expectedEventId && reg.eventId !== expectedEventId) throw new HttpError(400, "This pass belongs to a different event");
  if (organizer.role === "club" && organizer.clubId !== ev.clubId)
    throw new HttpError(403, "Only the organizing club can mark attendance for this event");
  if (reg.status === "attended") throw new HttpError(409, `${student.name} is already checked in`);

  const parts = attendancePoints(ev.type, reg.volunteer);
  const total = parts.reduce((s, p) => s + p.points, 0);
  const certificate = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(registrations)
      .set({ status: "attended", attendedAt: new Date() })
      .where(and(eq(registrations.id, reg.id), eq(registrations.status, "registered")))
      .returning();
    if (!updated) throw new HttpError(409, `${student.name} is already checked in`);
    for (const p of parts) await awardPoints(tx, student.id, p.points, p.reason, ev.id);
    return ev.certificateEnabled ? issueCertificate(tx, reg) : null;
  });

  const c = await counts(ev.id);
  publish({ type: "attendance:new", data: { eventId: ev.id, ...c, clubId: ev.clubId, studentName: student.name } });
  await notify(student.id, { type: "attendance", title: "Attendance confirmed", message: templates.attended(ev.title, total), link: "/student/attendance" });
  if (certificate)
    await notify(
      student.id,
      { type: "certificate", title: "Certificate ready", message: templates.certificate(ev.title), link: `/verify/certificate/${certificate.certId}` },
      student.email,
    );
  return {
    student: { name: student.name, rollNo: student.rollNo, department: student.department },
    event: { id: ev.id, title: ev.title },
    pointsAwarded: total,
    certificateId: certificate?.certId ?? null,
    ...c,
  };
}
