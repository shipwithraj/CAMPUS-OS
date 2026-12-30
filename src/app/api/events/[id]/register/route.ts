import { requireUser } from "@/lib/auth";
import { handler, ok, readJson, toInt } from "@/lib/http";
import { registerForEvent } from "@/services/registration";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handler(async (req, { params }: Ctx) => {
  const user = await requireUser(req, ["student"]);
  const id = toInt((await params).id, "event id");
  const body = req.headers.get("content-length") === "0" ? {} : await readJson(req).catch(() => ({}) as Record<string, unknown>);
  const result = await registerForEvent(user, id, Boolean(body.volunteer));
  return ok(result, "Registration confirmed", 201);
});
