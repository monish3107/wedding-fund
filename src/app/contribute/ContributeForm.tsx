"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { PublicCampaign } from "@/lib/types";
import { formatINR, parseRupeesToPaise, paiseToDecimalString } from "@/lib/money";

type Kind = "named" | "anonymous";
interface Done {
  donation_id: string;
  amount_paise: number;
}

function newKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID().replace(/-/g, "");
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
}

export function ContributeForm({ campaign }: { campaign: PublicCampaign }) {
  const [kind, setKind] = useState<Kind | null>(null);
  const [name, setName] = useState("");
  const [amountText, setAmountText] = useState("");
  const [reference, setReference] = useState("");
  const [message, setMessage] = useState("");
  const [messagePublic, setMessagePublic] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [copied, setCopied] = useState(false);
  // One key per form session: double-clicks and retries after a network failure are de-duplicated server-side.
  const idemKey = useRef<string>(newKey());

  const amountPaise = useMemo(() => parseRupeesToPaise(amountText), [amountText]);
  const amountProblem =
    amountText.trim() === ""
      ? null
      : amountPaise === null
        ? "Enter a valid amount (up to 2 decimals)"
        : amountPaise < campaign.min_amount_paise
          ? `Minimum contribution is ${formatINR(campaign.min_amount_paise)}`
          : amountPaise > campaign.max_amount_paise
            ? `Maximum contribution is ${formatINR(campaign.max_amount_paise)}`
            : null;
  const amountOk = amountPaise !== null && !amountProblem;

  if (!campaign.accepting_contributions) {
    return (
      <div className="card mt-8 p-6 text-center">
        <p className="font-serif text-2xl text-maroon">Contributions are currently closed</p>
        <p className="mt-2 text-sm text-maroon-900/70">
          {!campaign.upi_id && !campaign.qr_image_url
            ? "Payment details haven't been set up yet. Please check back soon."
            : "Thank you for your kindness. Please check back later."}
        </p>
        <Link href="/leaderboard" className="btn-outline mt-5">
          View Contributors
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="card mt-8 p-6 text-center">
        <p className="text-4xl">💛</p>
        <h2 className="mt-2 font-serif text-3xl text-maroon">Thank you!</h2>
        <p className="mt-3 text-sm leading-relaxed">
          Thank you for being part of our journey! Your contribution has been submitted successfully. It will appear on the leaderboard once the payment is verified.
        </p>
        <div className="mx-auto mt-5 max-w-xs rounded-xl bg-gold-300/25 p-4">
          <p className="text-xs uppercase tracking-widest text-gold-600">Your donation ID</p>
          <p className="mt-1 select-all font-mono text-lg font-semibold">{done.donation_id}</p>
          <p className="mt-1 text-sm">{formatINR(done.amount_paise)}</p>
        </div>
        <p className="mt-3 text-xs text-maroon-900/60">Please keep this ID in case you need to contact the couple about your contribution.</p>
        <Link href="/leaderboard" className="btn-primary mt-6">
          View Contributors
        </Link>
      </div>
    );
  }

  const upiLink =
    amountOk && campaign.upi_id
      ? `upi://pay?pa=${encodeURIComponent(campaign.upi_id)}&pn=${encodeURIComponent(campaign.couple_names)}&am=${paiseToDecimalString(amountPaise!)}&cu=INR&tn=${encodeURIComponent("Wedding gift")}`
      : null;

  async function copyUpi() {
    try {
      await navigator.clipboard.writeText(campaign.upi_id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable: the ID is visible and selectable */
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || !kind) return;
    const errs: Record<string, string> = {};
    if (kind === "named" && name.trim().length < 2) errs.donor_name = "Please enter your name";
    if (!amountOk) errs.amount = amountProblem ?? "Enter an amount";
    if (!/^[A-Za-z0-9\s]{8,40}$/.test(reference.trim())) errs.transaction_reference = "Enter the UPI transaction reference / UTR from your payment app";
    setFieldErrors(errs);
    setError(null);
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/donations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          is_anonymous: kind === "anonymous",
          ...(kind === "named" ? { donor_name: name } : {}),
          amount: amountText,
          transaction_reference: reference,
          message: message.trim() || null,
          message_public: messagePublic,
          idempotency_key: idemKey.current,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error ?? "Something went wrong. Please try again.");
        return;
      }
      setDone({ donation_id: json.data.donation_id, amount_paise: json.data.amount_paise });
    } catch {
      // Same idempotency key is reused on retry, so no duplicate is created.
      setError("Network problem. Please check your connection and tap Submit again — you won't be charged twice.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-6" noValidate>
      {/* Step 1 */}
      <section className="card p-5">
        <h2 className="font-serif text-xl text-maroon">1. How would you like to contribute?</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Contribution type">
          {(
            [
              ["named", "With my name", "Appear on the leaderboard"],
              ["anonymous", "Anonymously", "Shown as “Anonymous”"],
            ] as const
          ).map(([k, title, sub]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={`rounded-xl border-2 p-4 text-left transition ${kind === k ? "border-maroon bg-maroon/5" : "border-gold-300 hover:border-gold-500"}`}
            >
              <span className="block font-semibold">{title}</span>
              <span className="text-xs text-maroon-900/65">{sub}</span>
            </button>
          ))}
        </div>
        {kind === "anonymous" && (
          <p className="mt-3 rounded-lg bg-gold-300/20 p-3 text-xs leading-relaxed">
            Anonymous means anonymous <strong>on this website</strong>. We won&apos;t ask for your name, phone or email. Note that UPI and banking apps may
            independently show your payer details to the recipient.
          </p>
        )}
      </section>

      {kind && (
        <>
          {/* Step 2 */}
          <section className="card space-y-4 p-5">
            <h2 className="font-serif text-xl text-maroon">2. Your contribution</h2>
            {kind === "named" && (
              <div>
                <label htmlFor="name" className="label">Your name</label>
                <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" placeholder="e.g. Rahul Sharma" />
                <p className="hint">Shown on the leaderboard. Contributions under the same name are added together.</p>
                {fieldErrors.donor_name && <p className="mt-1 text-sm text-red-700">{fieldErrors.donor_name}</p>}
              </div>
            )}
            <div>
              <span className="label">Amount</span>
              <div className="flex flex-wrap gap-2">
                {campaign.suggested_amounts_paise.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setAmountText(paiseToDecimalString(p).replace(/\.00$/, ""))}
                    className={`rounded-full border px-4 py-2 text-sm font-medium ${amountPaise === p ? "border-maroon bg-maroon text-ivory-50" : "border-gold-300 hover:border-maroon"}`}
                  >
                    {formatINR(p)}
                  </button>
                ))}
              </div>
              <div className="relative mt-3">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-maroon-900/60">₹</span>
                <input
                  className="input pl-8"
                  inputMode="decimal"
                  value={amountText}
                  onChange={(e) => setAmountText(e.target.value)}
                  placeholder="Or enter a custom amount"
                  aria-label="Amount in rupees"
                />
              </div>
              <p className="hint">
                Between {formatINR(campaign.min_amount_paise)} and {formatINR(campaign.max_amount_paise)}.
              </p>
              {(amountProblem || fieldErrors.amount) && <p className="mt-1 text-sm text-red-700">{amountProblem ?? fieldErrors.amount}</p>}
            </div>
          </section>

          {/* Step 3: pay */}
          {amountOk && (
            <section className="card p-5 text-center">
              <h2 className="font-serif text-xl text-maroon">3. Pay using UPI</h2>
              <p className="mt-1 text-sm">
                Amount to pay: <strong className="font-serif text-2xl text-maroon">{formatINR(amountPaise!)}</strong>
              </p>
              {campaign.qr_image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={campaign.qr_image_url} alt={`UPI QR code for ${campaign.couple_names}`} className="mx-auto mt-4 w-64 max-w-full rounded-xl border border-gold-300 bg-white p-2" />
              ) : (
                <p className="mt-4 rounded-lg bg-gold-300/20 p-3 text-sm">QR code isn&apos;t available — please pay to the UPI ID below.</p>
              )}
              {campaign.upi_id && (
                <div className="mt-4 flex items-center justify-center gap-2">
                  <code className="select-all rounded-lg bg-gold-300/25 px-3 py-2 text-sm">{campaign.upi_id}</code>
                  <button type="button" onClick={copyUpi} className="btn-outline btn-sm">
                    {copied ? "Copied ✓" : "Copy UPI ID"}
                  </button>
                </div>
              )}
              {upiLink && (
                <a href={upiLink} className="btn-primary mt-4 sm:hidden">
                  Open my UPI app
                </a>
              )}
              <ol className="mx-auto mt-5 max-w-sm list-decimal space-y-1 pl-5 text-left text-sm">
                <li>Open your preferred UPI application.</li>
                <li>Scan the QR code.</li>
                <li>Enter or confirm the contribution amount.</li>
                <li>Complete the payment.</li>
                <li>Copy the UPI transaction reference / UTR from your payment app.</li>
                <li>Return here and submit your contribution below.</li>
              </ol>
              <p className="mt-3 text-xs text-maroon-900/60">Scanning the code does not confirm your payment — the couple verifies each contribution.</p>
            </section>
          )}

          {/* Step 4: confirm */}
          {amountOk && (
            <section className="card space-y-4 p-5">
              <h2 className="font-serif text-xl text-maroon">4. Confirm your payment</h2>
              <div>
                <label htmlFor="utr" className="label">UPI transaction reference / UTR</label>
                <input
                  id="utr"
                  className="input font-mono"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  maxLength={40}
                  autoCapitalize="characters"
                  autoComplete="off"
                  placeholder="e.g. 412345678901"
                />
                <p className="hint">Found in your payment app under transaction details (usually 12 digits).</p>
                {fieldErrors.transaction_reference && <p className="mt-1 text-sm text-red-700">{fieldErrors.transaction_reference}</p>}
              </div>
              {campaign.public_wishes && (
                <div>
                  <label htmlFor="wish" className="label">Wedding wish <span className="font-normal text-maroon-900/50">(optional)</span></label>
                  <textarea id="wish" className="input min-h-[96px]" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={300} placeholder="Wishing you a lifetime of happiness!" />
                  <label className="mt-2 flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={messagePublic} onChange={(e) => setMessagePublic(e.target.checked)} className="h-4 w-4 accent-maroon" />
                    Show my wish publicly once approved
                  </label>
                </div>
              )}
              {error && (
                <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
                  {error}
                </p>
              )}
              <button type="submit" disabled={submitting} className="btn-primary w-full">
                {submitting ? "Submitting…" : "Submit my contribution"}
              </button>
            </section>
          )}
        </>
      )}
    </form>
  );
}
