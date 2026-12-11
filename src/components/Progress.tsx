import type { PublicStats } from "@/lib/types";
import { formatINR } from "@/lib/format";

export function ProgressCard({ stats }: { stats: PublicStats }) {
  const pct = stats.percent;
  return (
    <div className="card p-6 text-center">
      <p className="text-sm uppercase tracking-widest text-gold-600">Raised so far</p>
      <p className="mt-1 font-serif text-4xl font-bold text-maroon sm:text-5xl">{formatINR(stats.total_raised_paise)}</p>
      {stats.target_amount_paise && pct !== null ? (
        <>
          <div
            className="mx-auto mt-5 h-3 w-full max-w-md overflow-hidden rounded-full bg-gold-300/40"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Fundraising progress"
          >
            <div className="h-full rounded-full bg-gradient-to-r from-gold-500 to-maroon transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-3 text-sm">
            <span className="font-semibold">{pct}%</span> of our {formatINR(stats.target_amount_paise)} target
            {stats.target_reached && <span className="ml-2 font-semibold text-maroon">🎉 Target reached — thank you!</span>}
          </p>
        </>
      ) : null}
      <p className="mt-4 text-sm text-maroon-900/70">
        {stats.verified_count} contribution{stats.verified_count === 1 ? "" : "s"} · {stats.unique_named_contributors} named contributor
        {stats.unique_named_contributors === 1 ? "" : "s"}
      </p>
    </div>
  );
}
