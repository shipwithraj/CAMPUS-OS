import crypto from "crypto";
import { requireUser } from "@/lib/auth";
import { handler, HttpError, ok, readJson } from "@/lib/http";

/** Uploads a banner to Cloudinary when configured; otherwise stores the (size-limited) data URL inline. */
export const POST = handler(async (req) => {
  await requireUser(req, ["club", "admin"]);
  const { dataUrl } = await readJson(req);
  if (typeof dataUrl !== "string" || !/^data:image\/(png|jpe?g|webp);base64,/.test(dataUrl)) throw new HttpError(422, "Upload a PNG, JPG or WEBP image");
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (cloud && key && secret) {
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = "campusos";
    const signature = crypto.createHash("sha1").update(`folder=${folder}&timestamp=${timestamp}${secret}`).digest("hex");
    const form = new FormData();
    form.set("file", dataUrl);
    form.set("api_key", key);
    form.set("timestamp", String(timestamp));
    form.set("folder", folder);
    form.set("signature", signature);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: "POST", body: form });
    if (res.ok) {
      const json = (await res.json()) as { secure_url: string };
      return ok({ url: json.secure_url, storage: "cloudinary" }, "Banner uploaded");
    }
    console.warn("[upload] Cloudinary failed, using inline storage", res.status);
  }
  if (dataUrl.length > 1_100_000) throw new HttpError(413, "Image too large (max ~800 KB without Cloudinary)");
  return ok({ url: dataUrl, storage: "inline" }, "Banner saved");
});
