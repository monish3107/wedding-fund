import type { RecentContribution } from "@/lib/types";
import { formatINR } from "@/lib/format";

export function RecentList({ items }: { items: RecentContribution[] }) {
  if (items.length === 0) {
    return <p className="py-6 text-center text-sm text-maroon-900/60">Be the first to contribute to our journey. 💛</p>;
  }
  return (
    <ul className="divide-y divide-gold-300/40">
      {items.map((c) => (
        <li key={c.id} className="py-3.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className={c.is_anonymous ? "font-medium italic" : "font-semibold"}>{c.donor_name}</span>
            <span className="font-serif text-lg font-semibold text-maroon">{formatINR(c.amount_paise)}</span>
          </div>
          {c.message && <p className="mt-1 break-words text-sm text-maroon-900/75">“{c.message}”</p>}
        </li>
      ))}
    </ul>
  );
}
