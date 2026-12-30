import { db } from "@/db";
import { notifications } from "@/db/schema";
import { publish } from "@/lib/bus";

type NotifyInput = { type: string; title: string; message: string; link?: string; dedupeKey?: string };

/** Sends a transactional email through Resend, or logs it when RESEND_API_KEY is missing. */
export async function sendEmail(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[email:console] to=${to} subject="${subject}" body="${text}"`);
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ from: process.env.RESEND_FROM || "CampusOS <onboarding@resend.dev>", to, subject, text }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.warn(`[email] Resend responded ${res.status}`);
  } catch (error) {
    console.warn("[email] Resend failed", error);
  }
}

/** Persists a notification (deduplicated by key) and pushes it live to the user's channel. */
export async function notify(userId: number, input: NotifyInput, email?: string) {
  const [row] = await db
    .insert(notifications)
    .values({ userId, ...input })
    .onConflictDoNothing({ target: notifications.dedupeKey })
    .returning();
  if (!row) return null;
  publish({ type: "notification", userId, data: row as unknown as Record<string, unknown> });
  if (email) void sendEmail(email, input.title, input.message);
  return row;
}

export const templates = {
  registered: (e: string) => `Your registration for ${e} is confirmed.`,
  tomorrow: (e: string, time: string, venue: string) => `${e} starts tomorrow at ${time}, ${venue}.`,
  closing: (e: string) => `Registration for ${e} closes in 2 hours.`,
  attended: (e: string, pts: number) => `Attendance confirmed for ${e}. +${pts} points.`,
  certificate: (e: string) => `Your certificate for ${e} is ready.`,
};
