"use client";

import { useState } from "react";
import type { PublicCampaign } from "@/lib/types";
import { paiseToDecimalString } from "@/lib/money";
import { apiCall } from "@/components/admin-client";

const rs = (p: number | null) => (p === null ? "" : paiseToDecimalString(p).replace(/\.00$/, ""));

export function SettingsForm({ initial }: { initial: PublicCampaign }) {
  const [v, setV] = useState({
    couple_names: initial.couple_names,
    campaign_title: initial.campaign_title,
    description: initial.description,
    wedding_date: initial.wedding_date ?? "",
    venue: initial.venue ?? "",
    target_amount: rs(initial.target_amount_paise),
    upi_id: initial.upi_id,
    min_amount: rs(initial.min_amount_paise),
    max_amount: rs(initial.max_amount_paise),
    suggested: initial.suggested_amounts_paise.map(rs).join(", "),
    is_active: initial.is_active,
    contributions_enabled: initial.contributions_enabled,
    public_wishes: initial.public_wishes,
    contact_info: initial.contact_info ?? "",
  });
  const [qrUrl, setQrUrl] = useState(initial.qr_image_url);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const text = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  const check = (k: "is_active" | "contributions_enabled" | "public_wishes") => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.checked }));

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    if (preview) URL.revokeObjectURL(preview);
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  async function uploadQr() {
    if (!file) return;
    setBusy(true);
    setMsg(null);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch("/api/admin/qr-upload", { method: "POST", body: fd });
      const j = await res.json().catch(() => null);
      if (res.ok && j?.success) {
        setQrUrl(j.data.qr_image_url);
        setFile(null);
        setPreview(null);
        setMsg({ type: "ok", text: "QR code updated." });
      } else setMsg({ type: "err", text: j?.error ?? "Upload failed" });
    } catch {
      setMsg({ type: "err", text: "Network error" });
    }
    setBusy(false);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const suggested = v.suggested.split(",").map((s) => s.trim()).filter(Boolean);
    const r = await apiCall("/api/admin/settings", "PATCH", {
      couple_names: v.couple_names,
      campaign_title: v.campaign_title,
      description: v.description,
      wedding_date: v.wedding_date || null,
      venue: v.venue || null,
      target_amount: v.target_amount || null,
      upi_id: v.upi_id,
      min_amount: v.min_amount,
      max_amount: v.max_amount,
      suggested_amounts: suggested,
      is_active: v.is_active,
      contributions_enabled: v.contributions_enabled,
      public_wishes: v.public_wishes,
      contact_info: v.contact_info || null,
    });
    setBusy(false);
    setMsg(r.ok ? { type: "ok", text: "Settings saved." } : { type: "err", text: r.error ?? "Failed" });
  }

  const field = (label: string, id: string, node: React.ReactNode, hint?: string) => (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      {node}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );

  return (
    <div className="space-y-6">
      {msg && (
        <p role="status" className={`rounded-lg p-3 text-sm ${msg.type === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800"}`}>
          {msg.text}
        </p>
      )}

      <section className="card space-y-4 p-5">
        <h2 className="font-serif text-xl text-maroon">UPI QR code</h2>
        <div className="flex flex-wrap items-start gap-6">
          <div>
            <p className="label">Current</p>
            {qrUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrUrl} alt="Current UPI QR" className="h-40 w-40 rounded-lg border border-gold-300 bg-white object-contain p-1" />
            ) : (
              <p className="flex h-40 w-40 items-center justify-center rounded-lg border border-dashed border-gold-400 p-2 text-center text-xs">No QR uploaded yet</p>
            )}
          </div>
          {preview && (
            <div>
              <p className="label">New (preview)</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="New QR preview" className="h-40 w-40 rounded-lg border-2 border-gold-500 bg-white object-contain p-1" />
            </div>
          )}
        </div>
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} aria-label="Choose QR image" className="block text-sm" />
        <p className="hint">PNG, JPEG or WebP, under 1 MB. Scan the preview with your UPI app before saving.</p>
        {file && (
          <button type="button" className="btn-primary btn-sm" disabled={busy} onClick={uploadQr}>
            Save new QR code
          </button>
        )}
      </section>

      <form onSubmit={save} className="card space-y-4 p-5">
        <h2 className="font-serif text-xl text-maroon">Details</h2>
        {field("Couple names", "couple_names", <input id="couple_names" className="input" value={v.couple_names} onChange={text("couple_names")} required />)}
        {field("Homepage heading", "campaign_title", <input id="campaign_title" className="input" value={v.campaign_title} onChange={text("campaign_title")} />)}
        {field("Message from the couple", "description", <textarea id="description" className="input min-h-[110px]" value={v.description} onChange={text("description")} />)}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("Wedding date", "wedding_date", <input id="wedding_date" type="date" className="input" value={v.wedding_date} onChange={text("wedding_date")} />)}
          {field("Venue (optional)", "venue", <input id="venue" className="input" value={v.venue} onChange={text("venue")} />)}
        </div>
        {field("Contact / help info (optional)", "contact_info", <input id="contact_info" className="input" value={v.contact_info} onChange={text("contact_info")} placeholder="e.g. WhatsApp +91 …" />)}

        <h2 className="pt-2 font-serif text-xl text-maroon">Payments</h2>
        {field("UPI ID", "upi_id", <input id="upi_id" className="input" value={v.upi_id} onChange={text("upi_id")} placeholder="name@bank" autoCapitalize="none" />)}
        <div className="grid gap-4 sm:grid-cols-3">
          {field("Fundraising target (₹)", "target_amount", <input id="target_amount" className="input" inputMode="decimal" value={v.target_amount} onChange={text("target_amount")} />, "Leave empty for no target")}
          {field("Minimum (₹)", "min_amount", <input id="min_amount" className="input" inputMode="decimal" value={v.min_amount} onChange={text("min_amount")} />)}
          {field("Maximum (₹)", "max_amount", <input id="max_amount" className="input" inputMode="decimal" value={v.max_amount} onChange={text("max_amount")} />)}
        </div>
        {field("Suggested amounts (₹, comma separated)", "suggested", <input id="suggested" className="input" value={v.suggested} onChange={text("suggested")} />)}

        <h2 className="pt-2 font-serif text-xl text-maroon">Visibility</h2>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-maroon" checked={v.is_active} onChange={check("is_active")} /> Campaign active</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-maroon" checked={v.contributions_enabled} onChange={check("contributions_enabled")} /> Accept new contributions (turn off to pause; the site and leaderboard stay public)</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-maroon" checked={v.public_wishes} onChange={check("public_wishes")} /> Show wedding wishes publicly</label>

        <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save settings"}</button>
      </form>
    </div>
  );
}
