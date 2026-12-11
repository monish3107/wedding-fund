import { describe, expect, it } from "vitest";
import { parseRupeesToPaise, formatINR, paiseToDecimalString } from "@/lib/money";
import { normalizeName, normalizeReference, sanitizeText, REFERENCE_PATTERN } from "@/lib/text";
import { csvCell, toCsv } from "@/lib/csv";

describe("money", () => {
  it("converts rupees to integer paise without float error", () => {
    expect(parseRupeesToPaise("500")).toBe(50000);
    expect(parseRupeesToPaise("19.99")).toBe(1999);
    expect(parseRupeesToPaise("0.1")).toBe(10);
    expect(parseRupeesToPaise("1,000")).toBe(100000);
    expect(parseRupeesToPaise("₹2,500.50")).toBe(250050);
    expect(parseRupeesToPaise(1234.5)).toBe(123450);
  });
  it("rejects invalid, zero, negative and over-precise amounts", () => {
    for (const bad of ["", "abc", "-5", "0", "0.00", "1.234", "1e3", "NaN", null, undefined, {}, Infinity, "99999999999999999999"]) {
      expect(parseRupeesToPaise(bad as never)).toBeNull();
    }
  });
  it("formats INR with Indian grouping", () => {
    expect(formatINR(18500000)).toBe("₹1,85,000");
    expect(paiseToDecimalString(250050)).toBe("2500.50");
    expect(paiseToDecimalString(100)).toBe("1.00");
  });
});

describe("text", () => {
  it("normalizes donor names by trim + case only", () => {
    expect(normalizeName("  Rahul   SHARMA ")).toBe("rahul sharma");
    expect(normalizeName("Rahul Sharma")).toBe(normalizeName("rahul sharma"));
    expect(normalizeName("Rahul Sharma")).not.toBe(normalizeName("Rahul Sharman")); // no fuzzy merge
  });
  it("normalizes and validates UTRs", () => {
    expect(normalizeReference(" upi 1234 5678 ")).toBe("UPI12345678");
    expect(REFERENCE_PATTERN.test("412345678901")).toBe(true);
    expect(REFERENCE_PATTERN.test("123")).toBe(false);
    expect(REFERENCE_PATTERN.test("abc-12345678")).toBe(false);
  });
  it("strips markup from user text", () => {
    expect(sanitizeText("<script>alert(1)</script>Congrats!", 100)).toBe("alert(1)Congrats!");
    expect(sanitizeText("a".repeat(500), 300)).toHaveLength(300);
  });
});

describe("csv", () => {
  it("escapes quotes/commas and neutralises formulas", () => {
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+91 99999")).toBe("'+91 99999");
    expect(csvCell(null)).toBe("");
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe("a,b\r\n1,x\r\n");
  });
});
