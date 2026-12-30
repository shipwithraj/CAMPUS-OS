import { requireUser } from "@/lib/auth";
import { handler, ok } from "@/lib/http";
import { adminCharts, platformTotals } from "@/services/analytics";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  await requireUser(req, ["admin"]);
  const [totals, charts] = await Promise.all([platformTotals(), adminCharts()]);
  const { stats, ...rest } = charts;
  const distribution = stats.reduce<Record<string, number>>((a, s) => ({ ...a, [s.health]: (a[s.health] ?? 0) + 1 }), {});
  return ok({ totals, charts: rest, distribution });
});
