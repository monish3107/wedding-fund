import { adminRoute, ok, readJson } from "@/lib/api";
import { rejectSchema } from "@/lib/validation";
import { rejectDonation } from "@/services/donations";

export const dynamic = "force-dynamic";

export const PATCH = adminRoute<{ id: string }>({}, async ({ req, params, admin }) => {
  const { reason } = rejectSchema.parse(await readJson(req));
  const r = await rejectDonation(params.id, reason, admin);
  return ok(r.donation, r.changed ? "Donation rejected" : "Donation was already rejected");
});
