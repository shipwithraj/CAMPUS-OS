import { eq } from "drizzle-orm";
import { db } from "@/db";
import { events } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { publish } from "@/lib/bus";
import { handler, HttpError, ok, readJson } from "@/lib/http";
import { eventStatsWithHealth } from "@/services/intelligence";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  await requireUser(req, ["admin"]);
  return ok((await eventStatsWithHealth()).reverse());
});

export const PATCH = handler(async (req) => {
  await requireUser(req, ["admin"]);
  const body = await readJson(req);
  const patch: Partial<typeof events.$inferInsert> = {};
  if (body.featured !== undefined) patch.featured = Boolean(body.featured);
  if (body.status !== undefined) {
    if (!["published", "cancelled", "pending"].includes(String(body.status))) throw new HttpError(422, "Invalid status");
    patch.status = String(body.status);
  }
  if (!Object.keys(patch).length) throw new HttpError(422, "Nothing to update");
  const [row] = await db.update(events).set(patch).where(eq(events.id, Number(body.id))).returning();
  if (!row) throw new HttpError(404, "Event not found");
  publish({ type: "stats:refresh", data: { eventId: row.id } });
  return ok(row, "Event updated");
});
