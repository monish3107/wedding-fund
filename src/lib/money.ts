/** All money is stored as integer paise. These helpers are the only place rupees <-> paise conversion happens. */

/**
 * Parse a rupee amount (string or number) into integer paise.
 * Accepts up to 2 decimal places. Returns null if invalid or not positive.
 * Uses string arithmetic so 19.99 never goes through floating point.
 */
export function parseRupeesToPaise(input: unknown): number | null {
  let s: string;
  if (typeof input === "number") {
    if (!Number.isFinite(input)) return null;
    s = String(input);
  } else if (typeof input === "string") {
    s = input.trim().replace(/[₹,\s]/g, "");
  } else {
    return null;
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const paise = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(paise) || paise <= 0) return null;
  return paise;
}

export function paiseToRupees(paise: number): number {
  return paise / 100;
}

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatINR(paise: number): string {
  return inr.format(paise / 100);
}

/** Rupees string with 2 decimals for CSV/UPI links, e.g. 250000 -> "2500.00" */
export function paiseToDecimalString(paise: number): string {
  const whole = Math.floor(paise / 100);
  const frac = String(paise % 100).padStart(2, "0");
  return `${whole}.${frac}`;
}
