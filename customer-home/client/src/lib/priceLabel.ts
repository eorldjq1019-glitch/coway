import ko from "@/locales/ko.json";

/**
 * 포맷터: 월 렌탈료 금액을 한글 통화 형식으로 반환하거나,
 * 금액이 0원 이하/null/undefined일 경우 '가격 문의'(price.inquiry)를 반환합니다.
 */
export function formatMonthlyOrInquiry(
  amount: number | null | undefined,
  t?: (key: string) => string,
  options?: { suffix?: string }
): string {
  if (amount === null || amount === undefined || isNaN(amount) || amount <= 0) {
    if (typeof t === "function") {
      const res = t("price.inquiry");
      if (res && res !== "price.inquiry") return res;
    }
    return (ko as Record<string, string>)["price.inquiry"] || "가격 문의";
  }

  const base = `월 ${amount.toLocaleString()}원`;
  return options?.suffix ? `${base}${options.suffix}` : base;
}
