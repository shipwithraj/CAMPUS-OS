import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { certificates, clubs, events } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handler, ok } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  const user = await requireUser(req, ["student"]);
  const rows = await db
    .select({ certId: certificates.certId, issuedAt: certificates.issuedAt, eventId: events.id, eventTitle: events.title, category: events.category, eventDate: events.startAt, organizer: clubs.name })
    .from(certificates)
    .innerJoin(events, eq(events.id, certificates.eventId))
    .innerJoin(clubs, eq(clubs.id, events.clubId))
    .where(eq(certificates.userId, user.id))
    .orderBy(desc(certificates.issuedAt));
  return ok(rows);
});
