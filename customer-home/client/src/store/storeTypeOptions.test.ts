import { describe, expect, it } from "vitest";
import {
  typeOptionsOf,
  showTypeButtons,
  activePriceTable,
  variantsForType,
  cellExtras,
  reviewTitleShown,
  cardThumb,
} from "./storeTypeOptions";
import type { PriceTable } from "@shared/pricing";

describe("storeTypeOptions pure functions", () => {
  const dummyPriceTable1: PriceTable = {
    cells: {
      "general:60:visit": { monthlyFee: 28900, listFee: 32900, promoFee: 24900, promoMonths: 6 },
    },
  };

  const dummyPriceTable2: PriceTable = {
    cells: {
      "general:60:visit": { monthlyFee: 33900, listFee: 37900 },
    },
  };

  const defaultPriceTable: PriceTable = {
    cells: {
      "general:60:visit": { monthlyFee: 25000 },
    },
  };

  it("타입 2개(냉정·냉온정) 상품에서 typeIndex 별 가격표 반환", () => {
    const product = {
      priceTable: defaultPriceTable,
      typeOptions: [
        { typeLabel: "냉정수기", variantModelCodes: ["CHP-01"], officialModelCodes: [], priceTable: dummyPriceTable1 },
        { typeLabel: "냉온정수기", variantModelCodes: ["CHP-02"], officialModelCodes: [], priceTable: dummyPriceTable2 },
      ],
    };

    const options = typeOptionsOf(product);
    expect(options.length).toBe(2);
    expect(showTypeButtons(options)).toBe(true);

    expect(activePriceTable(product, 0)).toBe(dummyPriceTable1);
    expect(activePriceTable(product, 1)).toBe(dummyPriceTable2);
    expect(activePriceTable(product, 99)).toBe(defaultPriceTable);
  });

  it("타입 없는 상품은 product.priceTable 반환", () => {
    const product = { priceTable: defaultPriceTable };
    expect(typeOptionsOf(product)).toEqual([]);
    expect(showTypeButtons(typeOptionsOf(product))).toBe(false);
    expect(activePriceTable(product, 0)).toBe(defaultPriceTable);
  });

  it("variantsForType 걸러냄 및 0개 매칭 시 전체 되돌림", () => {
    const variants = [
      { id: "v1", modelCode: "CP-01", colorName: "화이트" },
      { id: "v2", modelCode: "CP-02", colorName: "실버" },
    ];

    const option = {
      typeLabel: "기본",
      variantModelCodes: ["CP-01"],
      officialModelCodes: [],
      priceTable: dummyPriceTable1,
    };

    expect(variantsForType(variants, option)).toEqual([variants[0]]);

    // 매칭 0개인 경우
    const noMatchOption = {
      typeLabel: "기본",
      variantModelCodes: ["UNKNOWN-CODE"],
      officialModelCodes: [],
      priceTable: dummyPriceTable1,
    };
    expect(variantsForType(variants, noMatchOption)).toEqual(variants);

    // option이 없거나 variantModelCodes가 빈 경우
    expect(variantsForType(variants, null)).toEqual(variants);
    expect(variantsForType(variants, { ...option, variantModelCodes: [] })).toEqual(variants);
  });

  it("cellExtras 값 및 없음 처리", () => {
    const extras = cellExtras(dummyPriceTable1, 60, "visit");
    expect(extras).toEqual({
      listFee: 32900,
      promoFee: 24900,
      promoMonths: 6,
    });

    const emptyExtras = cellExtras(dummyPriceTable1, 36, "self");
    expect(emptyExtras).toEqual({
      listFee: null,
      promoFee: null,
      promoMonths: null,
    });

    expect(cellExtras(null, 60, "visit")).toEqual({
      listFee: null,
      promoFee: null,
      promoMonths: null,
    });
  });

  it("reviewTitleShown 4경우 (빈 제목, 본문 시작과 중복, 다른 제목, body 없음)", () => {
    // 1. 빈 제목 -> false
    expect(reviewTitleShown("", "좋은 제품입니다")).toBe(false);
    expect(reviewTitleShown(null, "좋은 제품입니다")).toBe(false);

    // 2. body가 title로 시작 (말줄임표 포함) -> false
    expect(reviewTitleShown("디자인이 깔끔하고 좋아요…", "디자인이 깔끔하고 좋아요 정말 마음에 듭니다")).toBe(false);
    expect(reviewTitleShown("완전 만족", "완전 만족합니다 추천해요")).toBe(false);

    // 3. 다른 제목 -> true
    expect(reviewTitleShown("강력 추천!", "배송도 빠르고 설치 기사님도 친절하셨어요")).toBe(true);

    // 4. body 없음 -> true
    expect(reviewTitleShown("제목만 있음", "")).toBe(true);
    expect(reviewTitleShown("제목만 있음", null)).toBe(true);
  });

  it("cardThumb 3경우 (variant.thumbUrl, product.image, fallback 빈 문자열)", () => {
    // 1. variant.thumbUrl 우선
    const prodWithVar = {
      image: "https://example.com/prod.webp",
      variants: [{ thumbUrl: "https://example.com/v_thumb.webp" }],
    };
    expect(cardThumb(prodWithVar)).toBe("https://example.com/v_thumb.webp");

    // 2. variant에 없으면 product.image
    const prodWithoutVar = {
      image: "https://example.com/prod.webp",
      variants: [],
    };
    expect(cardThumb(prodWithoutVar)).toBe("https://example.com/prod.webp");

    // 3. 둘 다 없으면 ""
    expect(cardThumb({})).toBe("");
    expect(cardThumb(null)).toBe("");
  });
});
