import { describe, it, expect } from "vitest";
import { buildRecommendRibbonItems } from "./recommendRibbonItems";

describe("buildRecommendRibbonItems", () => {
  const mockBanners = [
    { id: "b1", kind: "recommend", title: "배너 1", imageUrl: "https://example.com/b1.jpg", linkUrl: "/product/prod-1" },
    { id: "b2", kind: "recommend", title: "배너 2", imageUrl: "https://example.com/b2.jpg", linkUrl: "/product/prod-2" },
  ];

  const mockPublished = Array.from({ length: 10 }, (_, i) => ({
    id: `prod-${i + 1}`,
    name: `제품 ${i + 1}`,
    image: `https://example.com/prod-${i + 1}.jpg`,
    updatedAt: "2026-10-01T00:00:00.000Z",
    priceTable: {
      cells: {
        "general:36:visit": { monthlyFee: 29900, listFee: 32900, promoFee: null },
      },
    },
  }));

  it("1. productIds 빔 → 1차 리팩터 전 로직과 같은 결과 (모바일 6장, PC 8장 고정 단언)", () => {
    // PC (8장)
    const pcItems = buildRecommendRibbonItems({
      banners: mockBanners,
      published: mockPublished,
      isMobile: false,
      productIds: [],
    });

    expect(pcItems).toHaveLength(8);
    expect(pcItems.map((it) => it.id)).toEqual([
      "b1", "b2", "prod-3", "prod-4", "prod-5", "prod-6", "prod-7", "prod-8"
    ]);
    expect(pcItems[0]).toMatchObject({
      id: "b1",
      name: "제품 1",
      imageUrl: "https://example.com/b1.jpg",
      linkUrl: "/product/prod-1",
      monthlyFeeFormatted: "29,900",
    });
    expect(pcItems[1]).toMatchObject({
      id: "b2",
      name: "제품 2",
      imageUrl: "https://example.com/b2.jpg",
      linkUrl: "/product/prod-2",
      monthlyFeeFormatted: "29,900",
    });
    expect(pcItems[2]).toMatchObject({
      id: "prod-3",
      name: "제품 3",
      imageUrl: "https://example.com/prod-3.jpg",
      linkUrl: "/product/prod-3",
      monthlyFeeFormatted: "29,900",
    });

    // undefined 로 호출해도 동일
    const pcItemsUndef = buildRecommendRibbonItems({
      banners: mockBanners,
      published: mockPublished,
      isMobile: false,
    });
    expect(pcItemsUndef.map((it) => it.id)).toEqual(pcItems.map((it) => it.id));

    // 모바일 (6장)
    const mobileItems = buildRecommendRibbonItems({
      banners: mockBanners,
      published: mockPublished,
      isMobile: true,
      productIds: [],
    });
    expect(mobileItems).toHaveLength(6);
    expect(mobileItems.map((it) => it.id)).toEqual([
      "b1", "b2", "prod-3", "prod-4", "prod-5", "prod-6"
    ]);
  });

  it("2. 지정 3개 → 앞 3장이 그 순서로 노출", () => {
    const items = buildRecommendRibbonItems({
      banners: mockBanners,
      published: mockPublished,
      isMobile: false,
      productIds: ["prod-5", "prod-3", "prod-1"],
    });

    expect(items.length).toBeGreaterThanOrEqual(3);
    expect(items[0]).toMatchObject({
      id: "prod-5",
      name: "제품 5",
      linkUrl: "/product/prod-5",
    });
    expect(items[1]).toMatchObject({
      id: "prod-3",
      name: "제품 3",
      linkUrl: "/product/prod-3",
    });
    expect(items[2]).toMatchObject({
      id: "prod-1",
      name: "제품 1",
      linkUrl: "/product/prod-1",
    });
  });

  it("3. 공개에 없는 id 및 이미지 없는 상품은 건너뜀", () => {
    const publishedWithMissingImage = [
      ...mockPublished,
      {
        id: "prod-no-img",
        name: "이미지 없는 제품",
        updatedAt: "2026-10-01T00:00:00.000Z",
        priceTable: null,
      },
    ];

    const items = buildRecommendRibbonItems({
      banners: [],
      published: publishedWithMissingImage,
      isMobile: false,
      productIds: ["non-existent-id", "prod-no-img", "prod-7"],
    });

    // non-existent-id 와 prod-no-img 는 건너뛰고 prod-7 이 첫 번째로 나와야 함
    expect(items[0]).toMatchObject({
      id: "prod-7",
      name: "제품 7",
      linkUrl: "/product/prod-7",
    });
  });

  it("4. 지정과 배너가 같은 상품이면 1번만 포함", () => {
    // 배너 b1 은 prod-1 에 연결됨
    const items = buildRecommendRibbonItems({
      banners: mockBanners,
      published: mockPublished,
      isMobile: false,
      productIds: ["prod-1"],
    });

    const prod1Occurrences = items.filter(
      (it) => it.id === "prod-1" || it.id === "b1" || it.linkUrl === "/product/prod-1"
    );
    expect(prod1Occurrences).toHaveLength(1);
    expect(prod1Occurrences[0].id).toBe("prod-1");
  });

  it("5. 지정 8개: PC → 8장 전부 지정, 모바일 → 6장", () => {
    const eightIds = [
      "prod-1", "prod-2", "prod-3", "prod-4",
      "prod-5", "prod-6", "prod-7", "prod-8",
    ];

    const pcItems = buildRecommendRibbonItems({
      banners: mockBanners,
      published: mockPublished,
      isMobile: false,
      productIds: eightIds,
    });
    expect(pcItems).toHaveLength(8);
    expect(pcItems.map((it) => it.id)).toEqual(eightIds);

    const mobileItems = buildRecommendRibbonItems({
      banners: mockBanners,
      published: mockPublished,
      isMobile: true,
      productIds: eightIds,
    });
    expect(mobileItems).toHaveLength(6);
    expect(mobileItems.map((it) => it.id)).toEqual(eightIds.slice(0, 6));
  });
});
