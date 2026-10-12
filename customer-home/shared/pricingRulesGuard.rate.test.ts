import { describe, it, expect } from "vitest";
import { DEFAULT_PRICING_RULES, GlobalPricingRules } from "./pricing.js";
import { validatePricingRules } from "./pricingRulesGuard.js";

describe("pricingRulesGuard - prepay and business rate validation", () => {
  it("prepay {12: 6} 통과", () => {
    const rules: GlobalPricingRules = {
      ...DEFAULT_PRICING_RULES,
      prepay: { 12: 6 },
    };
    const errors = validatePricingRules(rules);
    expect(errors.filter((e) => e.includes("선납 할인율"))).toEqual([]);
  });

  it("prepay {12: 150} 오류·문구에 '선납 할인율'", () => {
    const rules: GlobalPricingRules = {
      ...DEFAULT_PRICING_RULES,
      prepay: { 12: 150 },
    };
    const errors = validatePricingRules(rules);
    const prepayErrors = errors.filter((e) => e.includes("선납 할인율"));
    expect(prepayErrors.length).toBeGreaterThan(0);
    expect(prepayErrors[0]).toContain("선납 할인율 (12개월)");
    expect(prepayErrors[0]).toContain("0 이상 100 이하의 비율");
  });

  it("business {36: -1} 오류·'사업자 할인율'", () => {
    const rules: GlobalPricingRules = {
      ...DEFAULT_PRICING_RULES,
      business: { 36: -1 },
    };
    const errors = validatePricingRules(rules);
    const bizErrors = errors.filter((e) => e.includes("사업자 할인율"));
    expect(bizErrors.length).toBeGreaterThan(0);
    expect(bizErrors[0]).toContain("사업자 할인율 (36개월)");
    expect(bizErrors[0]).toContain("0 이상 100 이하의 비율");
  });
});
