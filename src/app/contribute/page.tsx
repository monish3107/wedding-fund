import { loadCampaign } from "@/lib/public-data";
import { SiteHeader, SiteFooter, DbNotice } from "@/components/SiteShell";
import { ContributeForm } from "./ContributeForm";

export const dynamic = "force-dynamic";

export default async function ContributePage() {
  const campaign = await loadCampaign();
  return (
    <>
      <SiteHeader names={campaign?.couple_names} />
      <main className="mx-auto max-w-xl px-4 py-10">
        <h1 className="text-center font-serif text-4xl font-semibold text-maroon">Contribute to Our Journey</h1>
        <p className="mt-2 text-center text-sm text-maroon-900/70">Your blessings mean the world to us.</p>
        {!campaign ? <DbNotice /> : <ContributeForm campaign={campaign} />}
      </main>
      <SiteFooter campaign={campaign} />
    </>
  );
}
