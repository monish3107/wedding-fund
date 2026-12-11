import { getCurrentAdmin } from "@/lib/auth";
import { getAdminStats } from "@/services/admin-stats";
import { formatINR } from "@/lib/format";
import { OverviewClient } from "./OverviewClient";

export const dynamic = "force-dynamic";

export default async function AdminOverview() {
  const admin = (await getCurrentAdmin())!;
  const s = await getAdminStats();
  const cards = [
    ["Total funds raised", formatINR(s.total_raised_paise)],
    ["Verified donations", String(s.verified_count)],
    ["Pending", String(s.pending_count)],
    ["Rejected", String(s.rejected_count)],
    ["Unique named contributors", String(s.unique_named_contributors)],
    ["Anonymous donations", String(s.anonymous_count)],
  ];
  return (
    <div className="space-y-8">
      <h1 className="font-serif text-3xl text-maroon">Overview</h1>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {cards.map(([label, value]) => (
          <div key={label} className={`card p-4 ${label === "Pending" && s.pending_count > 0 ? "border-amber-400 bg-amber-50" : ""}`}>
            <p className="text-xs text-maroon-900/60">{label}</p>
            <p className="mt-1 font-serif text-2xl font-bold text-maroon">{value}</p>
          </div>
        ))}
      </section>

      {s.target_amount_paise && s.percent !== null && (
        <section className="card p-4">
          <div className="flex justify-between text-sm">
            <span>Fundraising progress</span>
            <span className="font-semibold">
              {s.percent}% of {formatINR(s.target_amount_paise)}
            </span>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-gold-300/40">
            <div className="h-full rounded-full bg-gradient-to-r from-gold-500 to-maroon" style={{ width: `${s.percent}%` }} />
          </div>
        </section>
      )}

      <OverviewClient role={admin.role} pending={s.pending_queue} recent={s.recent} top={s.top_contributors} />
    </div>
  );
}
