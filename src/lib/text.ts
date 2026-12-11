/** Strip control characters and HTML-ish tags, collapse whitespace. React escapes on render too; this is defence in depth. */
export function sanitizeText(input: string, maxLen: number): string {
  return input
    .normalize("NFKC")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/[<>]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function sanitizeName(input: string): string {
  return sanitizeText(input.replace(/\s+/g, " "), 80);
}

/** Name used for leaderboard grouping: trimmed, whitespace-collapsed, case-folded. No fuzzy matching. */
export function normalizeName(name: string): string {
  return name.normalize("NFKC").replace(/\s+/g, " ").trim().toLocaleLowerCase("en");
}

/** UTR / UPI reference: uppercase alphanumerics, 8-35 chars. */
export function normalizeReference(ref: string): string {
  return ref.replace(/\s+/g, "").toUpperCase();
}

export const REFERENCE_PATTERN = /^[A-Z0-9]{8,35}$/;

export function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
