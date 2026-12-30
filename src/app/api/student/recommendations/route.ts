import { requireUser } from "@/lib/auth";
import { handler, ok } from "@/lib/http";
import { recommendFor } from "@/services/recommendation";

export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  const user = await requireUser(req, ["student"]);
  const limit = Math.min(12, Number(new URL(req.url).searchParams.get("limit")) || 6);
  return ok(await recommendFor(user, limit));
});
