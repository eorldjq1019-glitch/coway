import { describe, expect, it } from "vitest";
import { fallbackFaqs } from "./faqFallback";
import { getContractDetails } from "../lib/partnerContract";

describe("PL-PAY1 — 세컨드잡 지급일 다음 달 말일", () => {
  it("fallbackFaqs 에서 id faq-payout 의 answer 에 말일이 있고 상담 때 안내가 없다", () => {
    const item = fallbackFaqs.find((f) => f.id === "faq-payout");
    expect(item).toBeDefined();
    expect(item?.answer).toContain("말일");
    expect(item?.answer).not.toContain("상담 때 안내");
  });

  it("getContractDetails().paymentDay 에 말일이 있고 10일이 없다", () => {
    const details = getContractDetails();
    expect(details.paymentDay).toContain("말일");
    expect(details.paymentDay).not.toContain("10일");
  });

  it("fallbackFaqs[2].id === 'faq-payout' 순서 유지", () => {
    expect(fallbackFaqs[2].id).toBe("faq-payout");
  });
});
