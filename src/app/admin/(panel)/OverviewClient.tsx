"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { AdminDonation, AdminRole, LeaderboardEntry } from "@/lib/types";
import { formatINR, formatDateTime } from "@/lib/format";
import { DonationDialog } from "@/components/DonationDialog";
import { statusStyles } from "@/components/admin-client";

export function OverviewClient({
  role,
  pending,
  recent,
  top,
}: {
  role: AdminRole;
  pending: AdminDonation[];
  recent: AdminDonation[];
  top: LeaderboardEntry[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState<AdminDonation | null>(null);

  const list = (items: AdminDonation[], empty: string) =>
    items.length === 0 ? (
      <p className="py-4 text-center text-sm text-maroon-900/60">{empty}</p>
    ) : (
      <ul className="divide-y divide-gold-300/40">
        {items.map((d) => (
          <li key={d.id}>
            <button type="button" onClick={() => setOpen(d)} className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-gold-300/10">
              <span className="min-w-0">
                <span className="block truncate font-medium">{d.is_anonymous ? "Anonymous" : d.donor_name}</span>
                <span className="block truncate font-mono text-xs text-maroon-900/60">
                  {d.donation_id} · {d.transaction_reference}
                </span>
                <span className="block text-xs text-maroon-900/50">{formatDateTime(d.created_at)}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-serif text-lg font-semibold">{formatINR(d.amount_paise)}</span>
                <span className={`badge ${statusStyles[d.payment_status]}`}>{d.payment_status}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    );

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl text-maroon">Pending verification</h2>
            <Link href="/admin/donations?status=pending" className="text-xs font-semibold underline">
              View all
            </Link>
          </div>
          {list(pending, "Nothing waiting — all caught up! 🎉")}
        </section>
        <section className="card p-5">
          <h2 className="font-serif text-xl text-maroon">Recent donations</h2>
          {list(recent, "No donations yet.")}
        </section>
        <section className="card p-5 lg:col-span-2">
          <h2 className="font-serif text-xl text-maroon">Top contributors</h2>
          {top.length === 0 ? (
            <p className="py-4 text-center text-sm text-maroon-900/60">No verified named contributions yet.</p>
          ) : (
            <ol className="mt-2 divide-y divide-gold-300/40">
              {top.map((t) => (
                <li key={t.rank} className="flex justify-between py-2 text-sm">
                  <span>
                    <span className="mr-3 font-semibold text-gold-600">{t.rank}</span>
                    {t.donor_name}
                  </span>
                  <span className="font-semibold">{formatINR(t.total_paise)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
      {open && (
        <DonationDialog
          donation={open}
          role={role}
          onClose={() => {
            setOpen(null);
            router.refresh();
          }}
          onChanged={(d) => setOpen(d)}
        />
      )}
    </>
  );
}
