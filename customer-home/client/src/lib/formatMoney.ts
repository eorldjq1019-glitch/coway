import ko from "@/locales/ko.json";

export interface FormatWonOptions {
  suffix?: string;
  inquiryLabel?: string;
  t?: (key: string) => string;
}

/**
 * Format Korean Won currency string or inquiry label.
 * Returns '가격 문의' (or localized inquiry label) if value is null, undefined, NaN, or <= 0.
 * Otherwise returns formatted string: '월 N원' (with optional suffix).
 */
export function formatWon(
  value: number | null | undefined,
  opts?: FormatWonOptions
): string {
  if (
    value === null ||
    value === undefined ||
    typeof value !== "number" ||
    Number.isNaN(value) ||
    value <= 0
  ) {
    if (opts?.inquiryLabel) {
      return opts.inquiryLabel;
    }
    if (typeof opts?.t === "function") {
      const res = opts.t("price.inquiry");
      if (res && res !== "price.inquiry") return res;
    }
    return (ko as Record<string, string>)["price.inquiry"] || "가격 문의";
  }

  const formatted = value.toLocaleString("ko-KR");
  const base = `월 ${formatted}원`;
  return opts?.suffix ? `${base}${opts.suffix}` : base;
}

/**
 * Delegation function for formatMonthlyOrInquiry (duplicates forbidden)
 */
export function formatMonthlyOrInquiry(
  amount: number | null | undefined,
  t?: (key: string) => string,
  options?: { suffix?: string }
): string {
  return formatWon(amount, {
    suffix: options?.suffix,
    t,
  });
}
