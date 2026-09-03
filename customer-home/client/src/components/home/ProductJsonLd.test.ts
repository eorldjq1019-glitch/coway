import { describe, expect, it } from "vitest";
import { buildProductJsonLd } from "./ProductJsonLd";

describe("M20: 제품 검색 노출 Schema.org 검증 (ProductJsonLd.test.ts)", () => {
  it("1. 단종 제품 제외: discontinued 상태 제품은 JSON-LD 생성에서 제외된다", () => {
    const products = [
      { id: "p1", name: "아이콘 정수기", status: "active", monthlyFee: 33900 },
      { id: "p2", name: "단종된 구형 정수기", status: "discontinued", monthlyFee: 25000 },
    ];

    const jsonLd = buildProductJsonLd(products);
    expect(jsonLd).toHaveLength(1);
    expect(jsonLd[0].name).toBe("아이콘 정수기");
    expect(jsonLd.some((item) => item.name.includes("구형"))).toBe(false);
  });

  it("2. 특판가 미포함: offers.price는 오직 일반 채널(general) 기준 가격만 반영한다", () => {
    const productWithSpecial = {
      id: "p1",
      name: "아이콘 정수기",
      monthlyFee: 33900,
      priceTable: {
        cells: {
          "general:60:visit": { monthlyFee: 33900 },
          "special:60:visit": { monthlyFee: 25000 }, // 특판가
        },
      },
    };

    const jsonLd = buildProductJsonLd([productWithSpecial]);
    expect(jsonLd).toHaveLength(1);
    // 특판가 25,000원이 아닌 일반가 33,900원이 반영되어야 함
    expect(jsonLd[0].offers.price).toBe(33900);
  });

  it("3. 품절 여부 반영: 모든 색상이 품절(soldout)이면 OutOfStock을 반환한다", () => {
    const inStockProd = {
      id: "p1",
      name: "아이콘",
      variants: [{ id: "v1", status: "active" }],
      monthlyFee: 30000,
    };
    const outOfStockProd = {
      id: "p2",
      name: "노블",
      variants: [{ id: "v2", status: "soldout" }],
      monthlyFee: 40000,
    };

    const jsonLd = buildProductJsonLd([inStockProd, outOfStockProd]);
    expect(jsonLd[0].offers.availability).toBe("https://schema.org/InStock");
    expect(jsonLd[1].offers.availability).toBe("https://schema.org/OutOfStock");
  });

  it("4. Schema.org 구조 검증: @context와 @type이 올바르게 생성된다", () => {
    const jsonLd = buildProductJsonLd([{ id: "p1", name: "테스트", monthlyFee: 10000 }]);
    expect(jsonLd[0]["@context"]).toBe("https://schema.org");
    expect(jsonLd[0]["@type"]).toBe("Product");
    expect(jsonLd[0].offers["@type"]).toBe("Offer");
    expect(jsonLd[0].offers.priceCurrency).toBe("KRW");
  });
});
