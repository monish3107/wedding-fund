import { adminRoute, ok, readJson } from "@/lib/api";
import { refundSchema } from "@/lib/validation";
import { refundDonation } from "@/services/donations";

export const dynamic = "force-dynamic";

export const PATCH = adminRoute<{ id: string }>({}, async ({ req, params, admin }) => {
  const { reason } = refundSchema.parse(await readJson(req));
  const r = await refundDonation(params.id, reason, admin);
  return ok(r.donation, r.changed ? "Donation marked as refunded" : "Donation was already refunded");
});
