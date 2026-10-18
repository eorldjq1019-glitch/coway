import { describe, it, expect } from "vitest";
import {
  buildCardDiscountView,
  formatSpendWan,
  formatDiscountWon,
  getMaxTierCount,
} from "./cardDiscountView";

describe("cardDiscountView", () => {
  it("빈 목록 및 null/undefined 입력 시 안전한 기본값 반환", () => {
    expect(buildCardDiscountView([])).toEqual({ cardCount: 0, maxDiscount: 0, rows: [] });
    expect(buildCardDiscountView(null)).toEqual({ cardCount: 0, maxDiscount: 0, rows: [] });
    expect(buildCardDiscountView(undefined)).toEqual({ cardCount: 0, maxDiscount: 0, rows: [] });
  });

  it("최대 할인액 계산 및 카드사 순서 내림차순 정렬", () => {
    const sample = [
      {
        issuer: "KB국민카드",
        tiers: [
          { minSpend: 300000, discount: 12000 },
          { minSpend: 700000, discount: 17000 },
        ],
      },
      {
        issuer: "현대카드",
        tiers: [
          { minSpend: 300000, discount: 13000 },
          { minSpend: 700000, discount: 17000 },
          { minSpend: 1500000, discount: 30000 },
        ],
      },
      {
        issuer: "신한카드",
        tiers: [
          { minSpend: 300000, discount: 10000 },
          { minSpend: 700000, discount: 15000 },
        ],
      },
    ];

    const view = buildCardDiscountView(sample);
    expect(view.cardCount).toBe(3);
    expect(view.maxDiscount).toBe(30000);
    expect(view.rows.map((r) => r.issuer)).toEqual(["현대카드", "KB국민카드", "신한카드"]);
  });

  it("구간(tiers)이 minSpend 오름차순으로 정렬됨", () => {
    const unordered = [
      {
        issuer: "롯데카드",
        tiers: [
          { minSpend: 1000000, discount: 20000 },
          { minSpend: 300000, discount: 13000 },
          { minSpend: 700000, discount: 16000 },
        ],
      },
    ];

    const view = buildCardDiscountView(unordered);
    expect(view.rows[0].tiers.map((t) => t.minSpend)).toEqual([300000, 700000, 1000000]);
    expect(view.rows[0].tiers.map((t) => t.discount)).toEqual([13000, 16000, 20000]);
  });

  it("금액 포맷 헬퍼가 만 단위 및 원 단위로 축약/표시함", () => {
    expect(formatSpendWan(300000)).toBe("30만↑");
    expect(formatSpendWan(700000)).toBe("70만↑");
    expect(formatSpendWan(1500000)).toBe("150만↑");
    expect(formatSpendWan(5000)).toBe("5,000원↑");
    expect(formatSpendWan(0)).toBe("0원↑");

    expect(formatDiscountWon(13000)).toBe("13,000원");
    expect(formatDiscountWon(30000)).toBe("30,000원");
  });

  it("최대 구간 개수(maxTierCount)를 안전하게 계산", () => {
    expect(getMaxTierCount([])).toBe(0);
    expect(getMaxTierCount(null)).toBe(0);
    expect(getMaxTierCount(undefined)).toBe(0);
    expect(getMaxTierCount({ cardCount: 0, maxDiscount: 0, rows: [] })).toBe(0);

    const rows = [
      {
        issuer: "KB국민카드",
        maxDiscount: 17000,
        tiers: [
          { minSpend: 300000, discount: 12000 },
          { minSpend: 700000, discount: 17000 },
        ],
      },
      {
        issuer: "현대카드",
        maxDiscount: 30000,
        tiers: [
          { minSpend: 300000, discount: 13000 },
          { minSpend: 700000, discount: 17000 },
          { minSpend: 1500000, discount: 30000 },
        ],
      },
    ];

    expect(getMaxTierCount(rows)).toBe(3);

    const view = buildCardDiscountView(rows);
    expect(getMaxTierCount(view)).toBe(3);

    // 구간 2개만 있는 경우
    const twoTiersOnly = [rows[0]];
    expect(getMaxTierCount(twoTiersOnly)).toBe(2);
  });
});
