import { handler, HttpError, ok } from "@/lib/http";
import { findCertificate } from "@/services/certificate";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req, { params }: Ctx) => {
  const { id } = await params;
  if (!/^CERT-\d{4}-[A-Z0-9]{5}$/i.test(id)) throw new HttpError(400, "Invalid certificate ID format");
  const cert = await findCertificate(id);
  if (!cert) throw new HttpError(404, "Certificate not found — it may be forged or revoked");
  return ok({ ...cert, status: "VERIFIED" }, "Certificate verified");
});
