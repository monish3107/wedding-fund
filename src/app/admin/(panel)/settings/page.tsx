import { getCampaignDoc, toPublicCampaign } from "@/services/campaign";
import { SettingsForm } from "./SettingsForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const campaign = toPublicCampaign(await getCampaignDoc());
  return (
    <div className="space-y-4">
      <h1 className="font-serif text-3xl text-maroon">Campaign settings</h1>
      <SettingsForm initial={campaign} />
    </div>
  );
}
