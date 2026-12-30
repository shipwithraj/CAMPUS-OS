import crypto from "crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { certificates, clubs, events, users } from "@/db/schema";
import type { Tx } from "./points";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const randomCode = (len: number) =>
  Array.from(crypto.randomBytes(len), (b) => ALPHABET[b % ALPHABET.length]).join("");

export const newCertId = () => `CERT-${new Date().getFullYear()}-${randomCode(5)}`;
export const newPassCode = () => `CE-${randomCode(4)}-${randomCode(4)}`;

/** Issues a certificate for a verified attendance (idempotent per registration). */
export async function issueCertificate(tx: Tx, reg: { id: number; userId: number; eventId: number }) {
  const [row] = await tx
    .insert(certificates)
    .values({ certId: newCertId(), registrationId: reg.id, userId: reg.userId, eventId: reg.eventId })
    .onConflictDoNothing({ target: certificates.registrationId })
    .returning();
  return row ?? null;
}

/** Public certificate lookup used by the verify page. */
export async function findCertificate(certId: string) {
  const [row] = await db
    .select({
      certId: certificates.certId,
      issuedAt: certificates.issuedAt,
      studentName: users.name,
      rollNo: users.rollNo,
      department: users.department,
      eventTitle: events.title,
      eventDate: events.startAt,
      venue: events.venue,
      category: events.category,
      organizer: clubs.name,
      coordinator: clubs.coordinator,
    })
    .from(certificates)
    .innerJoin(users, eq(users.id, certificates.userId))
    .innerJoin(events, eq(events.id, certificates.eventId))
    .innerJoin(clubs, eq(clubs.id, events.clubId))
    .where(eq(certificates.certId, certId.toUpperCase()));
  return row ?? null;
}
