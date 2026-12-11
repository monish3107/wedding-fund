import { loadLeaderboard } from "@/lib/public-data";
import { SiteHeader, SiteFooter, DbNotice } from "@/components/SiteShell";
import { LeaderboardClient } from "./LeaderboardClient";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const { campaign, stats, board, recent } = await loadLeaderboard();
  return (
    <>
      <SiteHeader names={campaign?.couple_names} />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-center font-serif text-4xl font-semibold text-maroon">Our Contributors</h1>
        <p className="mt-2 text-center text-sm text-maroon-900/70">With heartfelt thanks to everyone who has joined our journey.</p>
        {!stats || !board ? <DbNotice /> : null}
        <LeaderboardClient initial={{ stats, board, recent }} acceptingContributions={campaign?.accepting_contributions ?? false} />
      </main>
      <SiteFooter campaign={campaign} />
    </>
  );
}
