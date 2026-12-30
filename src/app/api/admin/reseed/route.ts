import { requireUser } from "@/lib/auth";
import { handler, ok } from "@/lib/http";
import { seedDatabase } from "@/services/seed";

export const POST = handler(async (req) => {
  await requireUser(req, ["admin"]);
  return ok(await seedDatabase(), "Demo data reseeded");
});
