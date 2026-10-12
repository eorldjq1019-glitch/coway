import { describe, it, expect } from "vitest";
import { DEFAULT_PRICING_RULES, GlobalPricingRules } from "./pricing.js";
import {
  validatePricingRules,
  GlobalPricingRulesSaveSchema,
  diffPricingRules,
} from "./pricingRulesGuard.js";

describe("pricingRulesGuard", () => {
  it("정상 규칙 → 빈 배열", () => {
    const errors = validatePricingRules(DEFAULT_PRICING_RULES);
    expect(errors).toEqual([]);
  });

  it("autoDebitDiscount -1 → 오류 1개, 문구에 '자동이체 할인'", () => {
    const invalid: GlobalPricingRules = {
      ...DEFAULT_PRICING_RULES,
      autoDebitDiscount: -1,
    };
    const errors = validatePricingRules(invalid);
    expect(errors.length).toBe(1);
    expect(errors[0]).toContain("자동이체 할인");
  });

  it("simultaneousRate 101 → 오류", () => {
    const invalid: GlobalPricingRules = {
      ...DEFAULT_PRICING_RULES,
      bundle: {
        ...DEFAULT_PRICING_RULES.bundle,
        simultaneousRate: 101,
      },
    };
    const errors = validatePricingRules(invalid);
    expect(errors.some((e) => e.includes("동시구매 결합할인율"))).toBe(true);
  });

  it("NaN → '비어 있습니다'", () => {
    const invalid: GlobalPricingRules = {
      ...DEFAULT_PRICING_RULES,
      autoDebitDiscount: NaN,
    };
    const errors = validatePricingRules(invalid);
    expect(errors.some((e) => e.includes("비어 있습니다"))).toBe(true);
  });

  it("registrationInstallments 0 → 오류", () => {
    const invalid: GlobalPricingRules = {
      ...DEFAULT_PRICING_RULES,
      registrationInstallments: 0,
    };
    const errors = validatePricingRules(invalid);
    expect(errors.some((e) => e.includes("등록비 분납 횟수"))).toBe(true);
  });

  it("GlobalPricingRulesSaveSchema.safeParse: 음수 규칙 실패, 정상 규칙 성공", () => {
    const normalParsed = GlobalPricingRulesSaveSchema.safeParse(DEFAULT_PRICING_RULES);
    expect(normalParsed.success).toBe(true);

    const negativeParsed = GlobalPricingRulesSaveSchema.safeParse({
      ...DEFAULT_PRICING_RULES,
      registrationFee: -5000,
    });
    expect(negativeParsed.success).toBe(false);
  });

  it("diffPricingRules: 한 값만 바꾸면 길이 1·before/after 문자열 확인, 같은 규칙이면 길이 0, cards 개수 바뀌면 '제휴카드 설정' 한 줄", () => {
    // 같은 규칙
    const sameDiffs = diffPricingRules(DEFAULT_PRICING_RULES, { ...DEFAULT_PRICING_RULES });
    expect(sameDiffs.length).toBe(0);

    // 한 값만 변경
    const modified: GlobalPricingRules = {
      ...DEFAULT_PRICING_RULES,
      autoDebitDiscount: 2000,
    };
    const oneDiff = diffPricingRules(DEFAULT_PRICING_RULES, modified);
    expect(oneDiff.length).toBe(1);
    expect(oneDiff[0].label).toBe("자동이체 할인");
    expect(oneDiff[0].before).toBe("1,000원");
    expect(oneDiff[0].after).toBe("2,000원");

    // cards 개수 변경
    const cardsChanged: GlobalPricingRules = {
      ...DEFAULT_PRICING_RULES,
      cards: DEFAULT_PRICING_RULES.cards.slice(0, 2),
    };
    const cardDiffs = diffPricingRules(DEFAULT_PRICING_RULES, cardsChanged);
    expect(cardDiffs.some((d) => d.label === "제휴카드 설정")).toBe(true);
    const cardItem = cardDiffs.find((d) => d.label === "제휴카드 설정");
    expect(cardItem?.before).toBe(`이전 ${DEFAULT_PRICING_RULES.cards.length}개`);
    expect(cardItem?.after).toBe("2개");
  });
});
