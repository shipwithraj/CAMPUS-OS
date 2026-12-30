import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { certificates, events, registrations, users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handler, HttpError, ok, toInt } from "@/lib/http";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const csvCell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export const GET = handler(async (req, { params }: Ctx) => {
  const user = await requireUser(req, ["club", "admin"]);
  const id = toInt((await params).id, "event id");
  const [ev] = await db.select().from(events).where(eq(events.id, id));
  if (!ev) throw new HttpError(404, "Event not found");
  if (user.role === "club" && ev.clubId !== user.clubId) throw new HttpError(403, "You can only view your club's registrations");
  const rows = await db
    .select({
      id: registrations.id,
      code: registrations.code,
      status: registrations.status,
      volunteer: registrations.volunteer,
      registeredAt: registrations.createdAt,
      attendedAt: registrations.attendedAt,
      name: users.name,
      email: users.email,
      rollNo: users.rollNo,
      department: users.department,
      semester: users.semester,
      certificateId: certificates.certId,
    })
    .from(registrations)
    .innerJoin(users, eq(users.id, registrations.userId))
    .leftJoin(certificates, eq(certificates.registrationId, registrations.id))
    .where(eq(registrations.eventId, id))
    .orderBy(desc(registrations.createdAt));
  if (new URL(req.url).searchParams.get("format") === "csv") {
    const header = ["Name", "Roll No", "Department", "Semester", "Email", "Pass Code", "Status", "Registered At", "Attended At", "Certificate"];
    const lines = rows.map((r) =>
      [r.name, r.rollNo, r.department, r.semester, r.email, r.code, r.status, r.registeredAt.toISOString(), r.attendedAt?.toISOString() ?? "", r.certificateId ?? ""].map(csvCell).join(","),
    );
    return new Response([header.join(","), ...lines].join("\n"), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${ev.title.replace(/[^a-z0-9]+/gi, "-")}-registrations.csv"` },
    });
  }
  return ok({ event: ev, items: rows, registered: rows.length, attended: rows.filter((r) => r.status === "attended").length });
});
