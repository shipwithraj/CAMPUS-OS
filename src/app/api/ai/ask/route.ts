import { eq } from "drizzle-orm";
import { events } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handler, ok, readJson } from "@/lib/http";
import { validator } from "@/lib/validate";
import { askAI, eventStatsWithHealth } from "@/services/intelligence";

export const POST = handler(async (req) => {
  const user = await requireUser(req, ["club", "admin"]);
  const v = validator(await readJson(req));
  const question = v.str("question", { required: true, min: 3, max: 300, label: "Question" });
  v.done();
  const stats = await eventStatsWithHealth(user.role === "club" && user.clubId ? eq(events.clubId, user.clubId) : undefined);
  return ok(await askAI(question!, stats));
});
