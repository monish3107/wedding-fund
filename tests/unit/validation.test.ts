import { describe, expect, it } from "vitest";
import { donationInputSchema, settingsSchema } from "@/lib/validation";

const key = "abcdefghijklmnop1234";
const base = { amount: "1000", transaction_reference: "412345678901", idempotency_key: key };

describe("donation input validation", () => {
  it("named contribution requires a name", () => {
    expect(donationInputSchema.safeParse({ ...base, is_anonymous: false }).success).toBe(false);
    expect(donationInputSchema.safeParse({ ...base, is_anonymous: false, donor_name: "A" }).success).toBe(false);
    const ok = donationInputSchema.safeParse({ ...base, is_anonymous: false, donor_name: "  Rahul   Sharma " });
    expect(ok.success && ok.data.donor_name).toBe("Rahul Sharma");
    expect(ok.success && ok.data.amount_paise).toBe(100000);
  });

  it("anonymous contribution needs no name and rejects any identity field", () => {
    const ok = donationInputSchema.safeParse({ ...base, is_anonymous: true });
    expect(ok.success).toBe(true);
    expect(ok.success && ok.data.donor_name).toBeNull();
    expect(donationInputSchema.safeParse({ ...base, is_anonymous: true, donor_name: "Sneaky" }).success).toBe(false);
    // Unknown fields (phone, email, upi id, status...) are rejected outright
    for (const extra of [{ phone: "9999999999" }, { email: "a@b.c" }, { upi_id: "x@upi" }, { payment_status: "verified" }]) {
      expect(donationInputSchema.safeParse({ ...base, is_anonymous: true, ...extra }).success).toBe(false);
    }
  });

  it("rejects bad amounts and references", () => {
    expect(donationInputSchema.safeParse({ ...base, is_anonymous: true, amount: "-1" }).success).toBe(false);
    expect(donationInputSchema.safeParse({ ...base, is_anonymous: true, amount: "10.555" }).success).toBe(false);
    expect(donationInputSchema.safeParse({ ...base, is_anonymous: true, transaction_reference: "12" }).success).toBe(false);
    expect(donationInputSchema.safeParse({ ...base, is_anonymous: true, idempotency_key: "short" }).success).toBe(false);
  });

  it("normalizes the reference and sanitizes the wish", () => {
    const r = donationInputSchema.parse({ ...base, is_anonymous: true, transaction_reference: " upi 1234 5678 ", message: "<b>Love</b> you" });
    expect(r.transaction_reference).toBe("UPI12345678");
    expect(r.message).toBe("Love you");
  });
});

describe("settings validation", () => {
  it("converts rupee inputs to paise and checks min <= max", () => {
    const ok = settingsSchema.parse({ min_amount: "100", max_amount: "10000", target_amount: "500000", suggested_amounts: ["500", "1000"] });
    expect(ok.min_amount).toBe(10000);
    expect(ok.target_amount).toBe(50000000);
    expect(ok.suggested_amounts).toEqual([50000, 100000]);
    expect(settingsSchema.safeParse({ min_amount: "500", max_amount: "100" }).success).toBe(false);
  });
  it("validates UPI ID shape", () => {
    expect(settingsSchema.safeParse({ upi_id: "couple@okhdfcbank" }).success).toBe(true);
    expect(settingsSchema.safeParse({ upi_id: "not a upi" }).success).toBe(false);
  });
});
