import { adminRoute, ok, readJson } from "@/lib/api";
import { identitySchema } from "@/lib/validation";
import { setDonorIdentity } from "@/services/donations";

export const dynamic = "force-dynamic";

export const PATCH = adminRoute<{ id: string }>({}, async ({ req, params, admin }) => {
  const { identity } = identitySchema.parse(await readJson(req));
  return ok(await setDonorIdentity(params.id, identity, admin), "Donor identity updated");
});
