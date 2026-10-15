import { describe, it, expect } from "vitest";
import {
  matchVariantModelCodes,
  buildPriceTable,
  buildTypeOptionsDoc,
} from "./officialTypeDocs.mjs";

describe("officialTypeDocs", () => {
  describe("matchVariantModelCodes", () => {
    it("예시 매칭: 공식 꼬리 붙은 코드와 우리 꼬리 없는 코드 매칭", () => {
      const official = ["CP-7220N_BG", "CP-7220N_WT"];
      const ourVariants = ["CHP-7220N", "CP-7220N"];
      const result = matchVariantModelCodes(official, ourVariants);
      expect(result).toEqual(["CP-7220N"]);
    });

    it("완전 일치 코드 매칭 (예: CHPI-620L_BLACKV2)", () => {
      const official = ["CHPI-620L_BLACKV2"];
      const ourVariants = ["CHPI-620L_BLACKV2"];
      const result = matchVariantModelCodes(official, ourVariants);
      expect(result).toEqual(["CHPI-620L_BLACKV2"]);
    });

    it("매칭 0개인 경우 빈 배열 반환", () => {
      const official = ["BA-100_WH"];
      const ourVariants = ["CP-7220N", "CHP-7220N"];
      const result = matchVariantModelCodes(official, ourVariants);
      expect(result).toEqual([]);
    });

    it("중복 매칭 방지 및 원래 순서 유지", () => {
      const official = ["CP-7220N_BG", "CP-7220N_WT", "CHP-7220N_WH"];
      const ourVariants = ["CHP-7220N", "CP-7220N"];
      const result = matchVariantModelCodes(official, ourVariants);
      expect(result).toEqual(["CHP-7220N", "CP-7220N"]);
    });
  });

  describe("buildPriceTable", () => {
    it("cells, terms, careTypes 정상 조립 및 listFee/promoFee/promoMonths 포함", () => {
      const prices = [
        {
          careType: "visit",
          termMonths: 60,
          monthlyFee: 31900,
          baseFee: 34900,
          promoFee: 29900,
          promoMonths: 12,
        },
        {
          careType: "self",
          termMonths: 36,
          monthlyFee: 25900,
        },
      ];
      const pt = buildPriceTable(prices);
      expect(pt).not.toBeNull();
      expect(pt.terms).toEqual([36, 60]);
      expect(pt.careTypes).toEqual([
        { type: "visit", cycleMonths: 4, label: "방문관리" },
        { type: "self", cycleMonths: 0, label: "자가관리" },
      ]);
      expect(pt.cells).toEqual({
        "general:60:visit": {
          monthlyFee: 31900,
          listFee: 34900,
          promoFee: 29900,
          promoMonths: 12,
        },
        "general:36:self": {
          monthlyFee: 25900,
        },
      });
      expect(pt.autoDebitIncluded).toBe(false);
      expect(pt.version).toBe(1);
    });

    it("유효하지 않은 term, 잘못된 careType, 비정수 또는 0 이하 monthlyFee 제외", () => {
      const prices = [
        { careType: "visit", termMonths: 50, monthlyFee: 30000 }, // term not in 36,60,72,84,108
        { careType: "unknown", termMonths: 36, monthlyFee: 30000 },
        { careType: "visit", termMonths: 36, monthlyFee: -100 },
        { careType: "visit", termMonths: 36, monthlyFee: 0 },
        { careType: "visit", termMonths: 36, monthlyFee: 32.5 },
      ];
      const pt = buildPriceTable(prices);
      expect(pt.terms).toEqual([]);
      expect(pt.careTypes).toEqual([]);
      expect(pt.cells).toEqual({});
    });

    it("같은 키는 첫 번째 값 유지", () => {
      const prices = [
        { careType: "visit", termMonths: 60, monthlyFee: 30000 },
        { careType: "visit", termMonths: 60, monthlyFee: 40000 },
      ];
      const pt = buildPriceTable(prices);
      expect(pt.cells["general:60:visit"].monthlyFee).toBe(30000);
    });
  });

  describe("buildTypeOptionsDoc", () => {
    it("가격 있는 타입만 포함하고 가격 없는 타입은 제외", () => {
      const officialProduct = {
        types: [
          {
            typeLabel: "냉온정수기",
            modelCodes: ["CHP-7220N_BG"],
            prices: [{ careType: "visit", termMonths: 60, monthlyFee: 33900 }],
          },
          {
            typeLabel: "냉정수기",
            modelCodes: ["CP-7220N_BG"],
            prices: [], // 가격 없음
          },
        ],
        manuals: [],
      };
      const variants = [{ modelCode: "CHP-7220N" }, { modelCode: "CP-7220N" }];
      const doc = buildTypeOptionsDoc(officialProduct, variants);
      expect(doc.typeOptions).toHaveLength(1);
      expect(doc.typeOptions[0].typeLabel).toBe("냉온정수기");
      expect(doc.typeOptions[0].variantModelCodes).toEqual(["CHP-7220N"]);
      expect(doc.typeOptions[0].officialModelCodes).toEqual(["CHP-7220N_BG"]);
    });

    it("가격 있는 타입이 없으면 typeOptions는 빈 배열", () => {
      const officialProduct = { types: [{ typeLabel: "타입", prices: [] }] };
      const doc = buildTypeOptionsDoc(officialProduct, []);
      expect(doc.typeOptions).toEqual([]);
    });

    it("manuals 필터: https만, 중복 URL 제거, 최대 10개, title 80자 제한", () => {
      const officialProduct = {
        types: [],
        manuals: [
          { title: "설명서 1", url: "https://coway.com/manual1.pdf" },
          { title: "중복 설명서", url: "https://coway.com/manual1.pdf" },
          { title: "보안 취약", url: "http://coway.com/insecure.pdf" },
          { title: "A".repeat(100), url: "https://coway.com/long.pdf" },
          ...Array.from({ length: 15 }, (_, i) => ({
            title: `추가 ${i}`,
            url: `https://coway.com/extra-${i}.pdf`,
          })),
        ],
      };
      const doc = buildTypeOptionsDoc(officialProduct, []);
      expect(doc.manuals.length).toBeLessThanOrEqual(10);
      expect(doc.manuals.every((m) => m.url.startsWith("https://"))).toBe(true);
      expect(doc.manuals[0]).toEqual({ title: "설명서 1", url: "https://coway.com/manual1.pdf" });
      expect(doc.manuals[1].title.length).toBe(80);
      expect(doc.manuals.some((m) => m.url === "http://coway.com/insecure.pdf")).toBe(false);
    });
  });
});
