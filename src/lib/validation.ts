import { z } from "zod";
import { parseRupeesToPaise } from "./money";
import { normalizeReference, REFERENCE_PATTERN, sanitizeName, sanitizeText } from "./text";

const amountField = z.union([z.string(), z.number()], { required_error: "Amount is required", invalid_type_error: "Amount is invalid" });

export const donationInputSchema = z
  .object({
    is_anonymous: z.boolean({ required_error: "Choose named or anonymous contribution" }),
    donor_name: z.string().max(200).nullish(),
    amount: amountField,
    transaction_reference: z.string({ required_error: "Transaction reference is required" }).max(100),
    message: z.string().max(1000).nullish(),
    message_public: z.boolean().optional(),
    idempotency_key: z
      .string()
      .min(16, "Invalid request key")
      .max(64, "Invalid request key")
      .regex(/^[A-Za-z0-9_-]+$/, "Invalid request key"),
  })
  .strict()
  .transform((v, ctx) => {
    const amount_paise = parseRupeesToPaise(v.amount);
    if (amount_paise === null) {
      ctx.addIssue({ code: "custom", path: ["amount"], message: "Enter a valid amount in rupees (up to 2 decimals)" });
      return z.NEVER;
    }
    const reference = normalizeReference(v.transaction_reference);
    if (!REFERENCE_PATTERN.test(reference)) {
      ctx.addIssue({
        code: "custom",
        path: ["transaction_reference"],
        message: "Enter a valid UPI transaction reference (8–35 letters/digits)",
      });
      return z.NEVER;
    }
    let donor_name: string | null = null;
    if (v.is_anonymous) {
      // Anonymous submissions must never carry identity.
      if (v.donor_name && v.donor_name.trim() !== "") {
        ctx.addIssue({ code: "custom", path: ["donor_name"], message: "Anonymous contributions cannot include a name" });
        return z.NEVER;
      }
    } else {
      donor_name = sanitizeName(v.donor_name ?? "");
      if (donor_name.length < 2) {
        ctx.addIssue({ code: "custom", path: ["donor_name"], message: "Please enter your name (at least 2 characters)" });
        return z.NEVER;
      }
    }
    const message = v.message ? sanitizeText(v.message, 300) : "";
    return {
      is_anonymous: v.is_anonymous,
      donor_name,
      amount_paise,
      transaction_reference: reference,
      message: message || null,
      message_public: v.message_public ?? true,
      idempotency_key: v.idempotency_key,
    };
  });
export type DonationInput = z.output<typeof donationInputSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(200),
  password: z.string().min(1, "Password is required").max(200),
});

const rupees = (label: string) =>
  z
    .union([z.string(), z.number()])
    .transform((v, ctx) => {
      const p = parseRupeesToPaise(v);
      if (p === null) {
        ctx.addIssue({ code: "custom", message: `${label} must be a positive amount` });
        return z.NEVER;
      }
      return p;
    });

export const settingsSchema = z
  .object({
    couple_names: z.string().trim().min(1, "Couple names are required").max(120),
    campaign_title: z.string().trim().max(160),
    description: z.string().trim().max(1500),
    wedding_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
      .nullable()
      .or(z.literal("").transform(() => null)),
    venue: z.string().trim().max(200).nullable().transform((v) => v || null),
    target_amount: z.union([rupees("Target"), z.literal("").transform(() => null), z.null()]),
    upi_id: z
      .string()
      .trim()
      .max(100)
      .refine((v) => v === "" || /^[A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9.-]{1,63}$/.test(v), "Enter a valid UPI ID (name@bank)"),
    min_amount: rupees("Minimum"),
    max_amount: rupees("Maximum"),
    suggested_amounts: z.array(rupees("Suggested amount")).max(8),
    is_active: z.boolean(),
    contributions_enabled: z.boolean(),
    public_wishes: z.boolean(),
    contact_info: z.string().trim().max(300).nullable().transform((v) => v || null),
  })
  .partial()
  .strict()
  .superRefine((v, ctx) => {
    if (v.min_amount !== undefined && v.max_amount !== undefined && v.min_amount > v.max_amount) {
      ctx.addIssue({ code: "custom", path: ["max_amount"], message: "Maximum must be at least the minimum" });
    }
  });

export const rejectSchema = z.object({ reason: z.string().trim().min(3, "A reason is required").max(500) });
export const refundSchema = rejectSchema;
export const noteSchema = z.object({ note: z.string().trim().max(1000).nullable() });
export const identitySchema = z.object({
  identity: z.string().trim().max(40).nullable().transform((v) => (v ? v : null)),
});

export const createAdminSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(10, "Password must be at least 10 characters").max(200),
  role: z.enum(["super_admin", "admin"]).default("admin"),
});

export const updateAdminSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    is_active: z.boolean(),
    role: z.enum(["super_admin", "admin"]),
    password: z.string().min(10, "Password must be at least 10 characters").max(200),
  })
  .partial()
  .strict();

export const bootstrapSchema = createAdminSchema.omit({ role: true });
