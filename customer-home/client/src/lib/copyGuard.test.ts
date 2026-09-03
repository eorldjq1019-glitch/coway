import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { copyGuard, FORBIDDEN_COPY_PATTERNS } from "./copyGuard";

describe("M28: copyGuard 카피 무결성 검증 (copyGuard.test.ts)", () => {
  it("1. 금지 과장 카피 감지 시 위반 목록 반환", () => {
    const text = "지금 가입하면 등록비 전액 면제 혜택과 스트레스 0% 보장!";
    const violations = copyGuard(text);
    expect(violations.length).toBeGreaterThanOrEqual(2);
    expect(violations.some((v) => v.matched.includes("전액"))).toBe(true);
    expect(violations.some((v) => v.matched.includes("0%"))).toBe(true);
  });

  it("2. 정상 문구는 위반 없음 통과", () => {
    const text = "제휴카드 청구할인은 카드사 및 전월 실적에 따라 다릅니다.";
    const violations = copyGuard(text);
    expect(violations).toHaveLength(0);
  });

  it("3. ko.json 내 쇼룸/장바구니 문구에 금지된 과장 카피가 존재하지 않는다", () => {
    const koPath = path.resolve(__dirname, "../locales/ko.json");
    const koDict = JSON.parse(fs.readFileSync(koPath, "utf8"));

    const checkedKeys = [
      "showroom.cart.cardDiscountDesc",
      "showroom.cart.cardApplied",
      "showroom.cart.feeExemptSub",
      "careMode.selfDesc",
      "careMode.visitDesc",
      "showroom.housing.studio.feature2",
      "showroom.housing.apt84.feature2",
      "showroom.housing.apt84.appliancesSummary",
      "showroom.scale.spaceSpace100",
    ];

    for (const key of checkedKeys) {
      const val = koDict[key];
      expect(val).toBeDefined();
      const violations = copyGuard(val);
      expect(violations, `Key "${key}" failed copyGuard with value "${val}"`).toHaveLength(0);
    }
  });

  it("4. 전체 ko.json 내 '전액 면제', '스트레스 0%' 등 고위험 과장 표현 0건", () => {
    const koPath = path.resolve(__dirname, "../locales/ko.json");
    const koDict = JSON.parse(fs.readFileSync(koPath, "utf8"));

    for (const [key, val] of Object.entries(koDict)) {
      if (typeof val === "string") {
        for (const pattern of FORBIDDEN_COPY_PATTERNS) {
          const matched = pattern.test(val);
          pattern.lastIndex = 0;
          expect(matched, `Key ${key} contains forbidden pattern ${pattern}: "${val}"`).toBe(false);
        }
      }
    }
  });
});
