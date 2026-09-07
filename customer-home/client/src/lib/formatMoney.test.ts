import { describe, expect, it, vi } from "vitest";
import { formatMonthlyOrInquiry, formatWon } from "./formatMoney";

describe("formatMoney - formatWon", () => {
  it("formats positive amounts with Korean won currency", () => {
    expect(formatWon(24900)).toBe("월 24,900원");
    expect(formatWon(35000)).toBe("월 35,000원");
    expect(formatWon(129000)).toBe("월 129,000원");
  });

  it("appends optional suffix when provided for positive amounts", () => {
    expect(formatWon(24900, { suffix: "~" })).toBe("월 24,900원~");
    expect(formatWon(35000, { suffix: "~" })).toBe("월 35,000원~");
  });

  it("returns default '가격 문의' without suffix when value is null, undefined, NaN, 0, or negative", () => {
    expect(formatWon(null)).toBe("가격 문의");
    expect(formatWon(null, { suffix: "~" })).toBe("가격 문의");
    expect(formatWon(undefined)).toBe("가격 문의");
    expect(formatWon(undefined, { suffix: "~" })).toBe("가격 문의");
    expect(formatWon(NaN)).toBe("가격 문의");
    expect(formatWon(0)).toBe("가격 문의");
    expect(formatWon(0, { suffix: "~" })).toBe("가격 문의");
    expect(formatWon(-5000)).toBe("가격 문의");
  });

  it("uses custom inquiryLabel when value is invalid/null", () => {
    expect(formatWon(null, { inquiryLabel: "별도 문의" })).toBe("별도 문의");
    expect(formatWon(undefined, { inquiryLabel: "별도 문의" })).toBe("별도 문의");
    expect(formatWon(0, { inquiryLabel: "별도 문의" })).toBe("별도 문의");
    expect(formatWon(24900, { inquiryLabel: "별도 문의" })).toBe("월 24,900원");
  });

  it("uses custom t translation function when provided and inquiryLabel is not set", () => {
    const t = vi.fn((key: string) => {
      if (key === "price.inquiry") return "Inquire";
      return key;
    });
    expect(formatWon(null, { t })).toBe("Inquire");
    expect(t).toHaveBeenCalledWith("price.inquiry");
  });

  it("delegates formatMonthlyOrInquiry correctly", () => {
    expect(formatMonthlyOrInquiry(35000)).toBe("월 35,000원");
    expect(formatMonthlyOrInquiry(35000, undefined, { suffix: "~" })).toBe("월 35,000원~");
    expect(formatMonthlyOrInquiry(null)).toBe("가격 문의");
    expect(formatMonthlyOrInquiry(0)).toBe("가격 문의");
  });
});
