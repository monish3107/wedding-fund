import { z } from "zod";
import { parseRupeesToPaise } from "./money";
import type { DonationQuery } from "@/services/donations";

const optionalDate = (endOfDay: boolean) =>
  z
    .string()
    .optional()
    .transform((v) => {
      if (!v) return undefined;
      const d = new Date(`${v}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}+05:30`);
      return Number.isNaN(d.getTime()) ? undefined : d;
    });

const optionalRupees = z
  .string()
  .optional()
  .transform((v) => (v ? parseRupeesToPaise(v) ?? undefined : undefined));

const schema = z.object({
  status: z.enum(["pending", "verified", "rejected", "refunded"]).optional().catch(undefined),
  kind: z.enum(["named", "anonymous"]).optional().catch(undefined),
  from: optionalDate(false),
  to: optionalDate(true),
  min: optionalRupees,
  max: optionalRupees,
  q: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).catch(25).default(25),
});

export function parseDonationQuery(sp: URLSearchParams): DonationQuery {
  const v = schema.parse(Object.fromEntries(sp.entries()));
  return {
    status: v.status,
    kind: v.kind,
    from: v.from,
    to: v.to,
    minPaise: v.min,
    maxPaise: v.max,
    q: v.q,
    page: v.page,
    limit: v.limit,
  };
}
