import { adminRoute, ok } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { saveQrImage } from "@/services/campaign";

export const dynamic = "force-dynamic";

export const POST = adminRoute({}, async ({ req, admin }) => {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new AppError("Choose an image file to upload", 400);
  if (file.size > 1_000_000) throw new AppError("QR image must be under 1 MB", 400);
  const url = await saveQrImage(Buffer.from(await file.arrayBuffer()), file.type, admin.id);
  return ok({ qr_image_url: url }, "QR code updated");
});
