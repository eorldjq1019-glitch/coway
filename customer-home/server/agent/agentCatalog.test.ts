import { describe, it, expect } from "vitest";
import { isProductVisible, toAgentProduct, listAgentProducts, quoteForAgent } from "./agentCatalog.js";
import { computeRentalQuote } from "../../shared/rentalQuote.js";
import { DEFAULT_PRICING_RULES, type PriceTable } from "../../shared/pricing.js";

const table1: PriceTable = {
  terms: [36, 60, 72, 84],
  careTypes: [
    { type: "visit", cycleMonths: 4, label: "방문관리" },
    { type: "self", cycleMonths: 6, label: "셀프관리" },
  ],
  cells: {
    "general:36:visit": { monthlyFee: 31900 },
    "general:36:self": { monthlyFee: 27900 },
    "general:60:visit": { monthlyFee: 26900 },
    "general:60:self": { monthlyFee: 22900 },
    "general:72:visit": { monthlyFee: 23900 },
    "general:72:self": { monthlyFee: 19900 },
    "general:84:visit": { monthlyFee: 18450 },
    "general:84:self": { monthlyFee: 14450 },
  },
  autoDebitIncluded: true,
  version: 2,
};

const table2: PriceTable = {
  terms: [36, 60],
  careTypes: [{ type: "visit", cycleMonths: 4, label: "방문관리" }],
  cells: {
    "general:36:visit": { monthlyFee: 42000 },
    "general:60:visit": { monthlyFee: 37000 },
  },
  autoDebitIncluded: true,
  version: 1,
};

const table3: PriceTable = {
  terms: [36, 60],
  careTypes: [{ type: "self", cycleMonths: 6, label: "셀프관리" }],
  cells: {
    "general:36:self": { monthlyFee: 19900 },
    "general:60:self": { monthlyFee: 15900 },
  },
  autoDebitIncluded: true,
  version: 3,
};

describe("agentCatalog 순수 함수 단위 테스트", () => {
  it("숨김 제품 제외 (visible: false, status: discontinued/hidden)", () => {
    const list = [
      { id: "p1", name: "공개 제품", visible: true },
      { id: "p2", name: "숨김 제품 1", visible: false },
      { id: "p3", name: "숨김 제품 2", visible: 0 },
      { id: "p4", name: "단종 제품", visible: true, status: "discontinued" },
      { id: "p5", name: "비공개 제품", visible: true, status: "hidden" },
      { id: "p6", name: "미발행 제품", isPublished: false },
    ];
    const res = listAgentProducts(list);
    expect(res.items.map((p) => p.id)).toEqual(["p1"]);
  });

  it("limit 21 → 20 상한 보정 및 기본 10", () => {
    const prods = Array.from({ length: 25 }, (_, i) => ({
      id: `prod_${String(i + 1).padStart(2, "0")}`,
      name: `제품 ${String(i + 1).padStart(2, "0")}`,
      visible: true,
    }));
    const resDefault = listAgentProducts(prods);
    expect(resDefault.items).toHaveLength(10);

    const resClamped = listAgentProducts(prods, { limit: 21 });
    expect(resClamped.items).toHaveLength(20);
  });

  it("커서로 다음 쪽 (겹침·누락 없음)", () => {
    const prods = Array.from({ length: 25 }, (_, i) => ({
      id: `p_${String(i + 1).padStart(2, "0")}`,
      name: `제품 ${String(i + 1).padStart(2, "0")}`,
      visible: true,
    }));

    const page1 = listAgentProducts(prods, { limit: 10 });
    expect(page1.items).toHaveLength(10);
    expect(page1.nextCursor).toBeTruthy();

    const page2 = listAgentProducts(prods, { limit: 10, cursor: page1.nextCursor! });
    expect(page2.items).toHaveLength(10);
    expect(page2.nextCursor).toBeTruthy();

    const page3 = listAgentProducts(prods, { limit: 10, cursor: page2.nextCursor! });
    expect(page3.items).toHaveLength(5);
    expect(page3.nextCursor).toBeNull();

    const allIds = [...page1.items, ...page2.items, ...page3.items].map((p) => p.id);
    expect(allIds).toHaveLength(25);
    expect(new Set(allIds).size).toBe(25);
    expect(allIds[0]).toBe("p_01");
    expect(allIds[24]).toBe("p_25");
  });

  it("q 부분일치 (이름·모델 대소문자 무시 및 variants[].modelCode 검색)", () => {
    const prods = [
      { id: "1", name: "아이콘 얼음정수기", model: "CHPI-7400N", visible: true },
      { id: "2", name: "노블 공기청정기2", model: "AP-2021A", visible: true },
      { id: "3", name: "더블케어 비데", model: "BAS38-A", visible: true },
      { id: "4", name: "노블 인덕션 프리덤", model: "CIR-F40", variants: [{ colorName: "화이트", modelCode: "CIR-F4011" }], visible: true },
    ];
    expect(listAgentProducts(prods, { q: "얼음" }).items.map((p) => p.id)).toEqual(["1"]);
    expect(listAgentProducts(prods, { q: "chpi" }).items.map((p) => p.id)).toEqual(["1"]);
    expect(listAgentProducts(prods, { q: "공기" }).items.map((p) => p.id)).toEqual(["2"]);
    expect(listAgentProducts(prods, { q: "bas38" }).items.map((p) => p.id)).toEqual(["3"]);
    expect(listAgentProducts(prods, { q: "f4011" }).items.map((p) => p.id)).toEqual(["4"]);
    expect(listAgentProducts(prods, { q: "없음" }).items).toHaveLength(0);
  });

  it("toAgentProduct 사양 최대 5줄 및 정규화", () => {
    const raw = {
      id: "prod_icon",
      name: "아이콘 정수기2",
      model: "CHP-7211N",
      category: "의류관리기",
      image: "https://example.com/icon.jpg",
      priceTable: table1,
      specsTable: [
        { label: "크기", value: "180 x 340 x 385 mm" },
        { label: "무게", value: "8.5kg" },
        { label: "탱크용량", value: "직수형" },
        { label: "소비전력", value: "2500W" },
        { label: "필터", value: "나노트랩" },
        { label: "추가사양", value: "6번째 사양" },
      ],
      updatedAt: new Date("2026-10-18T00:00:00.000Z"),
    };

    const out = toAgentProduct(raw, "https://coway.kr");
    expect(out.id).toBe("prod_icon");
    expect(out.category).toBe("의류청정기");
    expect(out.url).toBe("https://coway.kr/product/prod_icon");
    expect(out.specSummary).toHaveLength(5);
    expect(out.specSummary[0]).toBe("크기: 180 x 340 x 385 mm");
    expect(out.currency).toBe("KRW");
    expect(out.vatIncluded).toBe(true);
    expect(out.prices).toHaveLength(8);
  });

  it("견적 = computeRentalQuote 결과와 같음 (제품 3개 고정 입력), totalRental = 월×개월, 없는 조합 null", () => {
    const products = [
      { id: "p1", name: "정수기", priceTable: table1, promotions: [] },
      { id: "p2", name: "공기청정기", priceTable: table2, promotions: [] },
      { id: "p3", name: "비데", priceTable: table3, promotions: [] },
    ];

    const testCases: Array<{ prodIdx: number; term: 36 | 60 | 72 | 84; care: "visit" | "self" }> = [
      { prodIdx: 0, term: 84, care: "self" },
      { prodIdx: 1, term: 60, care: "visit" },
      { prodIdx: 2, term: 36, care: "self" },
    ];

    for (const tc of testCases) {
      const prod = products[tc.prodIdx];
      const res = quoteForAgent(prod, DEFAULT_PRICING_RULES, { termMonths: tc.term, careType: tc.care });
      expect(res).not.toBeNull();

      const expected = computeRentalQuote({
        priceTable: prod.priceTable,
        promotions: prod.promotions,
        rules: DEFAULT_PRICING_RULES,
        channel: "general",
        term: tc.term,
        careType: tc.care,
      })!;

      expect(res!.monthlyFee).toBe(expected.monthlyFee);
      expect(res!.promoMonthlyFee).toBe(expected.promoMonthlyFee);
      expect(res!.registrationFee).toBe(expected.registrationFee);
      expect(res!.ownershipTransferMonth).toBe(expected.ownershipTransferMonth);
      expect(res!.totalRental).toBe(res!.monthlyFee * tc.term);
      expect((res as any).penaltyAt).toBeUndefined();
    }

    // 없는 조합 null 검증
    expect(quoteForAgent(products[1], DEFAULT_PRICING_RULES, { termMonths: 36, careType: "self" })).toBeNull();
    expect(quoteForAgent(products[2], DEFAULT_PRICING_RULES, { termMonths: 72, careType: "self" })).toBeNull();
    expect(quoteForAgent(products[0], DEFAULT_PRICING_RULES, { termMonths: 108 as any, careType: "visit" })).toBeNull();
  });
});
