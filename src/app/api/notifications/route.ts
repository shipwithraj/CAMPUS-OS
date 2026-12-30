import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handler, ok, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  const user = await requireUser(req);
  const items = await db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(100);
  return ok({ items, unread: items.filter((i) => !i.read).length });
});

export const PATCH = handler(async (req) => {
  const user = await requireUser(req);
  const body = await readJson(req);
  const where = body.all ? eq(notifications.userId, user.id) : and(eq(notifications.userId, user.id), eq(notifications.id, Number(body.id)));
  await db.update(notifications).set({ read: true }).where(where);
  return ok(null, body.all ? "All notifications marked as read" : "Marked as read");
});
