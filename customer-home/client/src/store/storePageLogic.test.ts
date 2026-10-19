import { describe, expect, it } from "vitest";
import {
  findCategory,
  productsForCategory,
  reviewCategoriesFor,
  sortProducts,
  paginate,
  searchProducts,
  bestFive,
  bannersByKind,
  memberBandState,
  productTabs,
  galleryImages,
  displayQuote,
  ctaPayload,
  mergeReviewPages,
} from "./storePageLogic";
import type { StoreCategoryNode } from "@shared/storeTypes";

describe("storePageLogic", () => {
  const tree: StoreCategoryNode[] = [
    {
      id: "cat-root",
      slug: "water",
      name: "정수기",
      parentId: null,
      order: 1,
      visible: true,
      productCategories: ["정수기"],
      includeProductIds: [],
      excludeProductIds: [],
      children: [
        {
          id: "cat-icon",
          slug: "icon-water",
          name: "아이콘정수기",
          parentId: "cat-root",
          order: 1,
          visible: true,
          productCategories: ["아이콘정수기"],
          includeProductIds: [],
          excludeProductIds: [],
          children: [],
        },
        {
          id: "cat-hidden",
          slug: "hidden-water",
          name: "숨김정수기",
          parentId: "cat-root",
          order: 2,
          visible: false,
          productCategories: ["숨김정수기"],
          includeProductIds: [],
          excludeProductIds: [],
          children: [],
        },
      ],
    },
  ];

  it("경계 1: findCategory — 숨김 카테고리는 null(404), 없는 slug도 null", () => {
    expect(findCategory(tree, "water")?.id).toBe("cat-root");
    expect(findCategory(tree, "icon-water")?.id).toBe("cat-icon");
    expect(findCategory(tree, "hidden-water")).toBeNull();
    expect(findCategory(tree, "non-existent")).toBeNull();
  });

  it("경계 2: sortProducts — 가격 정렬 시 null 가격 제품은 맨 뒤", () => {
    const p1 = { id: "p1", sortOrder: 1, priceTable: { cells: { "general:36:visit": { monthlyFee: 30000 } } } };
    const p2 = { id: "p2", sortOrder: 2, priceTable: null }; // 가격 없음 (null)
    const p3 = { id: "p3", sortOrder: 3, priceTable: { cells: { "general:36:visit": { monthlyFee: 20000 } } } };

    const sortedAsc = sortProducts([p1, p2, p3], "price_asc");
    expect(sortedAsc.map((p) => p.id)).toEqual(["p3", "p1", "p2"]);

    const sortedDesc = sortProducts([p1, p2, p3], "price_desc");
    expect(sortedDesc.map((p) => p.id)).toEqual(["p1", "p3", "p2"]);
  });

  it("경계 3: searchProducts — 1글자 검색어는 빈 결과", () => {
    const products = [{ id: "p1", name: "아이콘 정수기", modelCode: "CP-7210N", category: "water" }];
    expect(searchProducts(products, tree, " ")).toEqual([]);
    expect(searchProducts(products, tree, "아")).toEqual([]);
    expect(searchProducts(products, tree, "아이")).toHaveLength(1);
    expect(searchProducts(products, tree, "7210")).toHaveLength(1);
  });

  it("경계 4: productTabs — 스펙 정보 없으면 숨김, 카드 규칙 없으면 카드 혜택 숨김", () => {
    const noSpec = {
      detailImages: ["img1.jpg"],
      priceTable: { cells: { "general:36:visit": { monthlyFee: 10000 } } },
    };
    const tabsNoSpec = productTabs(noSpec, { cards: [{ issuer: "국민", tiers: [] }] } as any);
    expect(tabsNoSpec.find((t) => t.id === "spec")).toBeUndefined();
    expect(tabsNoSpec.find((t) => t.id === "detail")).toBeDefined();
    expect(tabsNoSpec.find((t) => t.id === "card")).toBeDefined();

    const noCard = {
      specs: { 용량: "1.5L" },
      detailImages: ["img1.jpg"],
    };
    const tabsNoCard = productTabs(noCard, { cards: [] } as any);
    expect(tabsNoCard.find((t) => t.id === "card")).toBeUndefined();
    expect(tabsNoCard.find((t) => t.id === "spec")).toBeDefined();
  });

  it("경계 5: galleryImages — variant.imageUrl || variant.thumbUrl || product.image 대체 순서 및 빈 값 제외", () => {
    const product = {
      image: "fallback.jpg",
      variants: [
        { imageUrl: "v1.jpg", thumbUrl: "t1.jpg" },
        { imageUrl: "", thumbUrl: "t2.jpg" },
        { imageUrl: "   ", thumbUrl: "" },
      ],
    };
    const imgs = galleryImages(product);
    expect(imgs).toEqual(["v1.jpg", "t2.jpg", "fallback.jpg"]);
  });

  it("경계 6: memberBandState — valid, invalid, error 세 상태 및 API code 보존", () => {
    expect(memberBandState({ valid: true, code: "REC123", partnerName: "홍길동" })).toEqual({
      state: "valid",
      code: "REC123",
      partnerName: "홍길동",
    });
    expect(memberBandState({ valid: true, code: "REC999" })).toEqual({
      state: "valid",
      code: "REC999",
      partnerName: "담당 매니저",
    });
    expect(memberBandState({ valid: false, reason: "not_found" })).toEqual({
      state: "invalid",
    });
    expect(memberBandState(new Error("network error"))).toEqual({
      state: "error",
    });
    expect(memberBandState(null)).toEqual({
      state: "error",
    });
  });

  it("경계 7: displayQuote — 프로모션 있는 제품의 displayQuote는 프로모션 없는 값과 동일", () => {
    const priceTable = {
      cells: {
        "general:60:visit": { monthlyFee: 35000, rentalPeriodMonths: 60, ownershipTransferMonths: 60 },
      },
    };
    const pWithPromo = {
      priceTable,
      promotions: [
        {
          id: "pr1",
          kind: "flatDiscountMonths",
          terms: [60],
          channels: ["general"],
          from: "2020-01-01",
          to: "2030-01-01",
          months: 6,
          label: "6개월 할인",
        },
      ],
    };
    const pWithoutPromo = { priceTable, promotions: [] };

    const quote1 = displayQuote(pWithPromo, null, { term: 60, careType: "visit" });
    const quote2 = displayQuote(pWithoutPromo, null, { term: 60, careType: "visit" });

    expect(quote1?.monthlyFee).toBe(quote2?.monthlyFee);
    expect(quote1?.totalPayable).toBe(quote2?.totalPayable);
  });

  it("경계 8: ctaPayload — consult/apply/purchase/cart 네 종류 payload 및 가격 미확정 플래그", () => {
    const product = { id: "p-icon", name: "아이콘 정수기" };
    const sel = { variantId: "v-silver", term: 60 as const, careType: "visit" as const };

    const c1 = ctaPayload("consult", product, sel, { monthlyFee: 35000 });
    expect(c1.intent).toBe("consult");
    expect(c1.monthlyTotal).toBe(35000);
    expect(c1.unknownPriceCount).toBe(0);

    const c2 = ctaPayload("apply", product, sel, { monthlyFee: 35000 });
    expect(c2.intent).toBe("apply");

    const c3 = ctaPayload("purchase", product, sel, null);
    expect(c3.intent).toBe("purchase");
    expect(c3.monthlyTotal).toBe(0);
    expect(c3.unknownPriceCount).toBe(1);

    const c4 = ctaPayload("cart", product, sel, undefined);
    expect(c4.intent).toBe("cart");
    expect(c4.monthlyTotal).toBe(0);
    expect(c4.unknownPriceCount).toBe(1);
  });

  it("경계 9: mergeReviewPages — 리뷰 두 페이지 누적 및 ID 중복 제거, 순서 유지", () => {
    const p1 = [
      { id: "r1", productCategory: "정수기", rating: 5, authorMasked: "김*", body: "좋아요1", isSample: false, visible: true, createdAt: "2026-01-02" },
      { id: "r2", productCategory: "정수기", rating: 5, authorMasked: "이*", body: "좋아요2", isSample: false, visible: true, createdAt: "2026-01-01" },
    ];
    const p2 = [
      { id: "r2", productCategory: "정수기", rating: 5, authorMasked: "이*", body: "좋아요2", isSample: false, visible: true, createdAt: "2026-01-01" },
      { id: "r3", productCategory: "정수기", rating: 5, authorMasked: "박*", body: "좋아요3", isSample: false, visible: true, createdAt: "2025-12-31" },
    ];
    const merged = mergeReviewPages(p1 as any, p2 as any);
    expect(merged.map((r) => r.id)).toEqual(["r1", "r2", "r3"]);
  });

  it("기타 유틸: reviewCategoriesFor, productsForCategory, paginate, bestFive, bannersByKind", () => {
    expect(reviewCategoriesFor(tree[0])).toEqual(["아이콘정수기", "숨김정수기"]);
    expect(reviewCategoriesFor(tree[0].children[0])).toEqual(["아이콘정수기"]);

    const pMap = { p1: { id: "p1" }, p2: { id: "p2" } };
    expect(productsForCategory({ ...tree[0], productIds: ["p1", "p2", "p99"] }, pMap)).toHaveLength(2);

    expect(paginate([1, 2, 3, 4, 5], 1, 2)).toEqual([1, 2]);
    expect(paginate([1, 2, 3, 4, 5], 2, 2)).toEqual([1, 2, 3, 4]);

    const banners = [
      { id: "b1", kind: "hero" as const, order: 2, visible: true, title: "b1", imageUrl: "", linkUrl: "" },
      { id: "b2", kind: "hero" as const, order: 1, visible: true, title: "b2", imageUrl: "", linkUrl: "" },
      { id: "b3", kind: "benefit" as const, order: 1, visible: true, title: "b3", imageUrl: "", linkUrl: "" },
    ];
    expect(bannersByKind(banners, "hero").map((b) => b.id)).toEqual(["b2", "b1"]);
  });

  it("bestFive: 빈 지정 -> 기존 결과와 동일, 지정 2개 -> 앞 2개 지정 순서 + 나머지 자동, 비공개 id 건너뜀", () => {
    const productsById = {
      p1: { id: "p1", name: "제품1" },
      p2: { id: "p2", name: "제품2" },
      p3: { id: "p3", name: "제품3" },
      p4: { id: "p4", name: "제품4" },
      p5: { id: "p5", name: "제품5" },
      p6: { id: "p6", name: "제품6" },
    };
    const node: StoreCategoryNode = {
      ...tree[0],
      productIds: ["p1", "p2", "p3", "p4", "p5", "p6"],
    };

    // 1. 빈 지정 -> 기존 결과와 동일 (앞 5개 p1~p5)
    expect(bestFive({ ...node, bestProductIds: [] }, productsById).map((p) => p.id)).toEqual([
      "p1", "p2", "p3", "p4", "p5",
    ]);
    expect(bestFive({ ...node, bestProductIds: undefined }, productsById).map((p) => p.id)).toEqual([
      "p1", "p2", "p3", "p4", "p5",
    ]);

    // 2. 지정 2개 (p4, p2) -> 앞 2개가 그 순서 + 나머지 자동 채움 (p1, p3, p5)
    expect(bestFive({ ...node, bestProductIds: ["p4", "p2"] }, productsById).map((p) => p.id)).toEqual([
      "p4", "p2", "p1", "p3", "p5",
    ]);

    // 3. 비공개/미존재 id 건너뜀 (p999, p-hidden 미존재, p3만 유효) -> p3 + 나머지 자동 채움 (p1, p2, p4, p5)
    expect(bestFive({ ...node, bestProductIds: ["p999", "p3", "p-hidden"] }, productsById).map((p) => p.id)).toEqual([
      "p3", "p1", "p2", "p4", "p5",
    ]);
  });
});
