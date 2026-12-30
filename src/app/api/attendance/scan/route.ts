import { requireUser } from "@/lib/auth";
import { handler, ok, readJson } from "@/lib/http";
import { validator } from "@/lib/validate";
import { scanAttendance } from "@/services/registration";

export const POST = handler(async (req) => {
  const user = await requireUser(req, ["club", "admin"]);
  const v = validator(await readJson(req));
  const code = v.str("code", { required: true, max: 2000, label: "Pass code" });
  const eventId = v.int("eventId", { min: 1 });
  v.done();
  const result = await scanAttendance(user, code!, eventId);
  return ok(result, `Checked in ${result.student.name} (+${result.pointsAwarded} pts)`);
});
