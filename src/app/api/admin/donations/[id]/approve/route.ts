import { adminRoute, ok } from "@/lib/api";
import { approveDonation } from "@/services/donations";

export const dynamic = "force-dynamic";

export const PATCH = adminRoute<{ id: string }>({}, async ({ params, admin }) => {
  const r = await approveDonation(params.id, admin);
  return ok(r.donation, r.changed ? "Donation approved" : "Donation was already approved");
});
