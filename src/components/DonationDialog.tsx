"use client";

import { useState } from "react";
import type { AdminDonation, AdminRole } from "@/lib/types";
import { formatINR, formatDateTime } from "@/lib/format";
import { apiCall, statusStyles } from "./admin-client";

type Mode = null | "reject" | "refund";

/** Donation detail + verification actions. Calls back with the updated donation after every change. */
export function DonationDialog({
  donation,
  role,
  onClose,
  onChanged,
}: {
  donation: AdminDonation;
  role: AdminRole;
  onClose: () => void;
  onChanged: (d: AdminDonation) => void;
}) {
  const [d, setD] = useState(donation);
  const [mode, setMode] = useState<Mode>(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState(donation.admin_note ?? "");
  const [identity, setIdentity] = useState(donation.donor_identity ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function run(path: string, body?: unknown, okText?: string) {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    const r = await apiCall<AdminDonation>(`/api/admin/donations/${d.id}/${path}`, "PATCH", body ?? {});
    setBusy(false);
    if (r.ok && r.data) {
      setD(r.data);
      onChanged(r.data);
      setMode(null);
      setReason("");
      setMsg({ type: "ok", text: okText ?? r.message ?? "Done" });
    } else {
      setMsg({ type: "err", text: r.error ?? "Failed" });
    }
  }

  const canApprove = d.payment_status === "pending" || (d.payment_status === "rejected" && role === "super_admin");

  const row = (k: string, v: React.ReactNode) => (
    <div className="flex justify-between gap-4 border-b border-gold-300/30 py-2 text-sm">
      <dt className="text-maroon-900/60">{k}</dt>
      <dd className="break-all text-right font-medium">{v}</dd>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Donation details">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-ivory-50 p-5 sm:rounded-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-serif text-2xl text-maroon">{d.donation_id}</h2>
            <span className={`badge mt-1 ${statusStyles[d.payment_status]}`}>{d.payment_status}</span>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost btn-sm" aria-label="Close">
            ✕
          </button>
        </div>

        <dl className="mt-3">
          {row("Donor", d.is_anonymous ? <em>Anonymous</em> : d.donor_name)}
          {row("Amount", <span className="font-serif text-lg">{formatINR(d.amount_paise)}</span>)}
          {row("Transaction reference", <span className="font-mono">{d.transaction_reference}</span>)}
          {row("Submitted", formatDateTime(d.created_at))}
          {row("Wish", d.message ? `“${d.message}”${d.message_public ? "" : " (not for public)"}` : "—")}
          {d.verified_by_name && row(d.payment_status === "rejected" ? "Actioned by" : "Verified by", `${d.verified_by_name} · ${formatDateTime(d.verified_at)}`)}
          {d.rejection_reason && row("Rejection reason", d.rejection_reason)}
          {d.refund_reason && row("Refund reason", d.refund_reason)}
          {!d.is_anonymous && d.donor_identity && row("Identity tag", d.donor_identity)}
        </dl>

        {d.payment_status === "pending" && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
            Check your UPI app or bank statement for a credit of <strong>{formatINR(d.amount_paise)}</strong> with reference <strong className="font-mono">{d.transaction_reference}</strong> before approving.
          </p>
        )}

        {msg && (
          <p role="status" className={`mt-3 rounded-lg p-3 text-sm ${msg.type === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800"}`}>
            {msg.text}
          </p>
        )}

        {mode ? (
          <div className="mt-4 space-y-2">
            <label className="label" htmlFor="reason">
              {mode === "reject" ? "Reason for rejection (required)" : "Reason for refund (required)"}
            </label>
            <textarea id="reason" className="input min-h-[80px]" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
            <div className="flex gap-2">
              <button type="button" disabled={busy || reason.trim().length < 3} className="btn-danger btn-sm" onClick={() => run(mode, { reason })}>
                Confirm {mode}
              </button>
              <button type="button" className="btn-ghost btn-sm" onClick={() => setMode(null)}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            {canApprove && (
              <button
                type="button"
                disabled={busy}
                className="btn-primary btn-sm"
                onClick={() => {
                  if (window.confirm(`Approve ${formatINR(d.amount_paise)} (${d.transaction_reference})? It will become public.`)) void run("approve");
                }}
              >
                Approve
              </button>
            )}
            {d.payment_status === "pending" && (
              <button type="button" disabled={busy} className="btn-outline btn-sm" onClick={() => setMode("reject")}>
                Reject
              </button>
            )}
            {d.payment_status === "verified" && (
              <button type="button" disabled={busy} className="btn-outline btn-sm" onClick={() => setMode("refund")}>
                Mark refunded
              </button>
            )}
          </div>
        )}

        <div className="mt-5">
          <label htmlFor="note" className="label">Internal note (never public)</label>
          <textarea id="note" className="input min-h-[64px]" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
          <button type="button" disabled={busy || note === (d.admin_note ?? "")} className="btn-outline btn-sm mt-2" onClick={() => run("note", { note: note.trim() || null }, "Note saved")}>
            Save note
          </button>
        </div>

        {!d.is_anonymous && (
          <div className="mt-5">
            <label htmlFor="identity" className="label">Keep as separate donor (optional tag)</label>
            <input id="identity" className="input" value={identity} onChange={(e) => setIdentity(e.target.value)} maxLength={40} placeholder="e.g. cousin, Pune" />
            <p className="hint">Donations with the same name but different tags are ranked as different people. Apply the same tag to every donation by the same person.</p>
            <button
              type="button"
              disabled={busy || identity.trim() === (d.donor_identity ?? "")}
              className="btn-outline btn-sm mt-2"
              onClick={() => run("identity", { identity: identity.trim() || null }, "Identity tag saved")}
            >
              Save tag
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
