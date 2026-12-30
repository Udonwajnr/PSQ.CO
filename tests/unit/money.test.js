import { describe, expect, it } from "vitest";
import { formatMoney } from "@/lib/money";

const digits = (text) => text.replace(/[^\d.,]/g, "");

describe("formatMoney", () => {
  it("converts minor units for display", () => {
    expect(digits(formatMoney(1250050, { currency: "NGN", locale: "en-NG" }))).toBe("12,500.50");
  });

  it("respects currencies without decimals", () => {
    expect(digits(formatMoney(5000, { currency: "JPY", locale: "en-US" }))).toBe("5,000");
  });

  it.each([12.5, "1000", NaN, null, 2 ** 53])("rejects %s, which is not whole minor units", (value) => {
    expect(() => formatMoney(value, { currency: "NGN", locale: "en-NG" })).toThrow(TypeError);
  });
});
