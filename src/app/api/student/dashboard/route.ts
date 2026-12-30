import { requireUser } from "@/lib/auth";
import { handler, ok } from "@/lib/http";
import { studentDashboard } from "@/services/analytics";
import { recommendFor } from "@/services/recommendation";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  const user = await requireUser(req, ["student"]);
  const [dash, recs] = await Promise.all([studentDashboard(user), recommendFor(user, 3)]);
  return ok({ ...dash, recommendations: recs.items, aiSummary: recs.summary });
});
