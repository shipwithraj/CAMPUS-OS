import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handler, ok, readJson } from "@/lib/http";
import { aiEnabled } from "@/services/ai";

export const dynamic = "force-dynamic";

const integrations = () => ({
  groq: aiEnabled(),
  resend: Boolean(process.env.RESEND_API_KEY),
  cloudinary: Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET),
  realtime: true,
  scheduler: true,
});

export const GET = handler(async (req) => {
  await requireUser(req, ["admin"]);
  const [row] = await db.select().from(settings).where(eq(settings.key, "system"));
  return ok({ settings: row?.value ?? {}, integrations: integrations() });
});

export const PUT = handler(async (req) => {
  await requireUser(req, ["admin"]);
  const body = await readJson(req);
  const value = {
    institution: String(body.institution ?? "").slice(0, 120),
    academicYear: String(body.academicYear ?? "").slice(0, 20),
    registrationOpen: Boolean(body.registrationOpen),
    autoCertificates: Boolean(body.autoCertificates),
    reminderHours: Math.min(72, Math.max(1, Number(body.reminderHours) || 24)),
  };
  await db.insert(settings).values({ key: "system", value }).onConflictDoUpdate({ target: settings.key, set: { value } });
  return ok({ settings: value, integrations: integrations() }, "Settings saved");
});
