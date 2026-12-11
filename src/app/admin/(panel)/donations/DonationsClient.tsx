"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminDonation, AdminRole } from "@/lib/types";
import { formatINR, formatDateTime } from "@/lib/format";
import { DonationDialog } from "@/components/DonationDialog";
import { apiCall, statusStyles } from "@/components/admin-client";

interface Filters {
  status: string;
  kind: string;
  from: string;
  to: string;
  min: string;
  max: string;
  q: string;
}
const EMPTY: Filters = { status: "", kind: "", from: "", to: "", min: "", max: "", q: "" };

function toQuery(f: Filters, page?: number, limit?: number): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v) p.set(k, v);
  if (page) p.set("page", String(page));
  if (limit) p.set("limit", String(limit));
  return p.toString();
}

export function DonationsClient({ role }: { role: AdminRole }) {
  const [filters, setFilters] = useState<Filters>(() => {
    if (typeof window === "undefined") return EMPTY;
    const sp = new URLSearchParams(window.location.search);
    return { ...EMPTY, status: sp.get("status") ?? "" };
  });
  const [applied, setApplied] = useState<Filters>(filters);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<AdminDonation[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<AdminDonation | null>(null);
  const limit = 25;

  const load = useCallback(async () => {
    setLoading(true);
    const r = await apiCall<{ items: AdminDonation[]; total: number }>(`/api/admin/donations?${toQuery(applied, page, limit)}`);
    if (r.ok && r.data) {
      setItems(r.data.items);
      setTotal(r.data.total);
      setError(null);
    } else setError(r.error ?? "Failed to load");
    setLoading(false);
  }, [applied, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const set = (k: keyof Filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setFilters((f) => ({ ...f, [k]: e.target.value }));
  const pages = Math.max(1, Math.ceil(total / limit));

  return (
    <>
      <form
        className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setApplied(filters);
        }}
      >
        <input className="input lg:col-span-2" placeholder="Search donation ID, name or reference" value={filters.q} onChange={set("q")} aria-label="Search" />
        <select className="input" value={filters.status} onChange={set("status")} aria-label="Status">
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
          <option value="refunded">Refunded</option>
        </select>
        <select className="input" value={filters.kind} onChange={set("kind")} aria-label="Donor type">
          <option value="">Named & anonymous</option>
          <option value="named">Named only</option>
          <option value="anonymous">Anonymous only</option>
        </select>
        <input className="input" type="date" value={filters.from} onChange={set("from")} aria-label="From date" />
        <input className="input" type="date" value={filters.to} onChange={set("to")} aria-label="To date" />
        <input className="input" inputMode="decimal" placeholder="Min ₹" value={filters.min} onChange={set("min")} aria-label="Minimum amount" />
        <input className="input" inputMode="decimal" placeholder="Max ₹" value={filters.max} onChange={set("max")} aria-label="Maximum amount" />
        <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
          <button type="submit" className="btn-primary btn-sm">Apply filters</button>
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={() => {
              setFilters(EMPTY);
              setApplied(EMPTY);
              setPage(1);
            }}
          >
            Clear
          </button>
          <a className="btn-outline btn-sm ml-auto" href={`/api/admin/export?${toQuery(applied)}`}>
            Export CSV
          </a>
        </div>
      </form>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-gold-300/25 text-left text-xs uppercase tracking-wider text-maroon-800">
            <tr>
              {["Donation ID", "Date", "Donor", "Amount", "Reference", "Status", "Verified by", "Verified at", ""].map((h) => (
                <th key={h} className="px-3 py-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gold-300/40">
            {loading && items.length === 0 ? (
              <tr><td colSpan={9} className="px-3 py-8 text-center text-maroon-900/60">Loading…</td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={9} className="px-3 py-8 text-center text-maroon-900/60">No donations match.</td></tr>
            ) : (
              items.map((d) => (
                <tr key={d.id} className="hover:bg-gold-300/10">
                  <td className="px-3 py-3 font-mono text-xs">{d.donation_id}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs">{formatDateTime(d.created_at)}</td>
                  <td className="px-3 py-3">{d.is_anonymous ? <em>Anonymous</em> : d.donor_name}</td>
                  <td className="px-3 py-3 font-semibold">{formatINR(d.amount_paise)}</td>
                  <td className="px-3 py-3 font-mono text-xs">{d.transaction_reference}</td>
                  <td className="px-3 py-3"><span className={`badge ${statusStyles[d.payment_status]}`}>{d.payment_status}</span></td>
                  <td className="px-3 py-3 text-xs">{d.verified_by_name ?? "—"}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs">{formatDateTime(d.verified_at)}</td>
                  <td className="px-3 py-3">
                    <button type="button" className="btn-outline btn-sm" onClick={() => setOpen(d)}>
                      {d.payment_status === "pending" ? "Review" : "View"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm">
        <span>{total} donation{total === 1 ? "" : "s"}</span>
        <div className="flex items-center gap-2">
          <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Prev</button>
          <span>Page {page} of {pages}</span>
          <button className="btn-ghost btn-sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next →</button>
        </div>
      </div>

      {open && (
        <DonationDialog
          donation={open}
          role={role}
          onClose={() => {
            setOpen(null);
            void load();
          }}
          onChanged={(d) => {
            setOpen(d);
            setItems((prev) => prev.map((x) => (x.id === d.id ? d : x)));
          }}
        />
      )}
    </>
  );
}
