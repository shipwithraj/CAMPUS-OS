import { requireUser } from "@/lib/auth";
import { handler, HttpError, ok } from "@/lib/http";
import { clubDashboard } from "@/services/analytics";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  const user = await requireUser(req, ["club"]);
  if (!user.clubId) throw new HttpError(400, "Your account is not linked to a club");
  return ok(await clubDashboard(user.clubId));
});
