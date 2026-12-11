import Link from "next/link";
import { loadHome } from "@/lib/public-data";
import { SiteHeader, SiteFooter, Ornament, DbNotice } from "@/components/SiteShell";
import { ProgressCard } from "@/components/Progress";
import { RecentList } from "@/components/RecentList";
import { formatDate, weddingPassed } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { campaign, stats, recent } = await loadHome();
  const accepting = campaign?.accepting_contributions ?? false;

  return (
    <>
      <SiteHeader names={campaign?.couple_names} />
      <main>
        {/* Hero */}
        <section className="relative overflow-hidden bg-gradient-to-b from-maroon-900 via-maroon to-maroon-700 px-4 pb-20 pt-16 text-center text-ivory-100">
          <p className="text-xs uppercase tracking-[0.35em] text-gold-300">Together with their families</p>
          <h1 className="mx-auto mt-4 max-w-3xl font-serif text-4xl font-semibold leading-tight sm:text-6xl">
            {campaign?.couple_names ?? "Our Wedding"}
          </h1>
          {campaign?.wedding_date && (
            <p className="mt-3 text-lg text-gold-300">
              {weddingPassed(campaign.wedding_date) ? "Married on " : ""}
              {formatDate(campaign.wedding_date)}
            </p>
          )}
          <div className="divider-ornament text-gold-400" aria-hidden="true">❖</div>
          {campaign?.campaign_title && <h2 className="font-serif text-2xl italic text-ivory-50 sm:text-3xl">{campaign.campaign_title}</h2>}
          {campaign?.description && <p className="mx-auto mt-4 max-w-2xl whitespace-pre-line text-base leading-relaxed text-ivory-200/90">{campaign.description}</p>}
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {accepting ? (
              <Link href="/contribute" className="btn bg-gold-400 px-8 text-maroon-900 hover:bg-gold-300">
                Contribute to Our Journey
              </Link>
            ) : (
              <span className="rounded-full border border-gold-400/60 px-6 py-3 text-sm text-gold-300">Contributions are currently closed</span>
            )}
            <Link href="/leaderboard" className="btn border border-gold-300 text-gold-300 hover:bg-gold-300/10">
              View Contributors
            </Link>
          </div>
        </section>

        <div className="mx-auto max-w-3xl space-y-10 px-4">
          {!campaign && <DbNotice />}

          {/* Wedding information */}
          {campaign && (campaign.venue || campaign.wedding_date) && (
            <section className="card -mt-10 relative p-6 text-center">
              <h2 className="font-serif text-2xl text-maroon">The Celebration</h2>
              <Ornament />
              <p className="font-medium">{campaign.couple_names}</p>
              {campaign.wedding_date && <p className="text-sm text-maroon-900/75">{formatDate(campaign.wedding_date)}</p>}
              {campaign.venue && <p className="text-sm text-maroon-900/75">{campaign.venue}</p>}
            </section>
          )}

          {/* Progress */}
          {stats && (
            <section className={campaign && (campaign.venue || campaign.wedding_date) ? "" : "-mt-10 relative"}>
              <ProgressCard stats={stats} />
              {accepting && (
                <div className="mt-6 text-center">
                  <Link href="/contribute" className="btn-primary px-10">
                    Contribute Now
                  </Link>
                </div>
              )}
            </section>
          )}

          {/* Recent contributions */}
          <section className="card p-6">
            <h2 className="text-center font-serif text-2xl text-maroon">Recent Contributions</h2>
            <Ornament />
            <RecentList items={recent} />
            <div className="mt-4 text-center">
              <Link href="/leaderboard" className="text-sm font-semibold text-maroon underline underline-offset-4">
                See the full leaderboard →
              </Link>
            </div>
          </section>
        </div>
      </main>
      <SiteFooter campaign={campaign} />
    </>
  );
}
