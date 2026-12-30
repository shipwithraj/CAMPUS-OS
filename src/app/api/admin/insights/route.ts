import { requireUser } from "@/lib/auth";
import { handler, ok } from "@/lib/http";
import { campusInsights } from "@/services/analytics";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  await requireUser(req, ["admin"]);
  return ok(await campusInsights());
});
