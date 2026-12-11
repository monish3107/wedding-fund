import Link from "next/link";
import type { PublicCampaign } from "@/lib/types";
import { formatDate } from "@/lib/format";

export function SiteHeader({ names }: { names?: string }) {
  return (
    <header className="sticky top-0 z-20 border-b border-gold-300/50 bg-ivory/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="font-serif text-xl font-semibold text-maroon">
          {names || "Our Wedding"}
        </Link>
        <nav className="flex items-center gap-1 text-sm font-medium">
          <Link href="/leaderboard" className="rounded-full px-3 py-2 hover:bg-gold-300/30">
            Contributors
          </Link>
          <Link href="/contribute" className="btn-primary btn-sm">
            Contribute
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ campaign }: { campaign: PublicCampaign | null }) {
  return (
    <footer className="mt-16 border-t border-gold-300/50 bg-maroon-900 px-4 py-10 text-center text-ivory-100">
      <p className="font-serif text-2xl">{campaign?.couple_names ?? "Our Wedding"}</p>
      {campaign?.wedding_date && <p className="mt-1 text-sm text-gold-300">{formatDate(campaign.wedding_date)}</p>}
      {campaign?.contact_info && <p className="mt-3 text-sm text-ivory-200/80">Need help? {campaign.contact_info}</p>}
      <p className="mt-6 text-xs text-ivory-200/60">
        © {new Date().getFullYear()} {campaign?.couple_names ?? "Our Wedding"}. With love and gratitude.
      </p>
    </footer>
  );
}

export function Ornament() {
  return (
    <div className="divider-ornament" aria-hidden="true">
      ❖
    </div>
  );
}

export function DbNotice() {
  return (
    <div className="mx-auto mt-6 max-w-xl rounded-xl border border-gold-400 bg-gold-300/20 p-4 text-center text-sm">
      We couldn&apos;t load the latest details just now. Please refresh in a moment.
    </div>
  );
}
