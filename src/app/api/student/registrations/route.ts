import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { certificates, clubs, events, registrations } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handler, ok } from "@/lib/http";
import { passToken } from "@/services/registration";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  const user = await requireUser(req, ["student"]);
  const rows = await db
    .select({ reg: registrations, ev: events, clubName: clubs.name, certificateId: certificates.certId })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .innerJoin(clubs, eq(clubs.id, events.clubId))
    .leftJoin(certificates, eq(certificates.registrationId, registrations.id))
    .where(eq(registrations.userId, user.id))
    .orderBy(desc(events.startAt));
  const now = Date.now();
  return ok(
    rows.map(({ reg, ev, clubName, certificateId }) => {
      const isPast = ev.endAt.getTime() < now;
      return {
        id: reg.id,
        code: reg.code,
        status: certificateId ? "certificate" : reg.status === "attended" ? "attended" : isPast ? "missed" : "registered",
        registeredAt: reg.createdAt,
        attendedAt: reg.attendedAt,
        certificateId,
        passToken: !isPast && reg.status !== "attended" ? passToken(reg, ev.endAt) : null,
        event: { id: ev.id, title: ev.title, category: ev.category, type: ev.type, venue: ev.venue, startAt: ev.startAt, endAt: ev.endAt, clubName, banner: ev.banner },
      };
    }),
  );
});
