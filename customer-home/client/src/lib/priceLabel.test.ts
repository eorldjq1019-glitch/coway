import { describe, expect, it, vi } from "vitest";
import { formatMonthlyOrInquiry } from "./priceLabel";

describe("formatMonthlyOrInquiry", () => {
  it("formats positive amounts with Korean won currency", () => {
    expect(formatMonthlyOrInquiry(35000)).toBe("월 35,000원");
    expect(formatMonthlyOrInquiry(129000)).toBe("월 129,000원");
  });

  it("appends optional suffix when provided", () => {
    expect(formatMonthlyOrInquiry(35000, undefined, { suffix: "~" })).toBe("월 35,000원~");
  });

  it("returns default '가격 문의' when amount is 0, negative, null, or undefined", () => {
    expect(formatMonthlyOrInquiry(0)).toBe("가격 문의");
    expect(formatMonthlyOrInquiry(-1000)).toBe("가격 문의");
    expect(formatMonthlyOrInquiry(null)).toBe("가격 문의");
    expect(formatMonthlyOrInquiry(undefined)).toBe("가격 문의");
    expect(formatMonthlyOrInquiry(NaN)).toBe("가격 문의");
  });

  it("uses custom t translation function when provided", () => {
    const t = vi.fn((key: string) => {
      if (key === "price.inquiry") return "価格お問い合わせ";
      return key;
    });
    expect(formatMonthlyOrInquiry(0, t)).toBe("価格お問い合わせ");
    expect(t).toHaveBeenCalledWith("price.inquiry");
  });
});
