import { adminRoute, ok, readJson } from "@/lib/api";
import { settingsSchema } from "@/lib/validation";
import { getCampaignDoc, toPublicCampaign, updateCampaign } from "@/services/campaign";

export const dynamic = "force-dynamic";

export const GET = adminRoute({}, async () => ok(toPublicCampaign(await getCampaignDoc())));

export const PATCH = adminRoute({}, async ({ req, admin }) => {
  const patch = settingsSchema.parse(await readJson(req));
  const updated = await updateCampaign(patch, admin.id);
  return ok(toPublicCampaign(updated), "Settings saved");
});
