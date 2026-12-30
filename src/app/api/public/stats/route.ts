import { handler, ok } from "@/lib/http";
import { platformTotals } from "@/services/analytics";
import { eventStatsWithHealth } from "@/services/intelligence";
import { and, eq, gte } from "drizzle-orm";
import { events } from "@/db/schema";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const [totals, upcoming] = await Promise.all([platformTotals(), eventStatsWithHealth(and(eq(events.status, "published"), gte(events.startAt, new Date())))]);
  const featured = [...upcoming.filter((e) => e.featured), ...upcoming.filter((e) => !e.featured).sort((a, b) => b.fill - a.fill)].slice(0, 6);
  return ok({ totals, featured });
});
