import { describe, it, expect, vi } from "vitest";
import { checkHomeLayout } from "./db/homeLayoutCheck.js";
import { DEFAULT_HOME_LAYOUT } from "../shared/homeLayout.js";
import type { StoreBanner, StoreCategory } from "../shared/storeTypes.js";

describe("server/db/homeLayoutCheck", () => {
  const baseDeps = {
    categories: [
      { id: "c1", slug: "water", name: "정수기·연수기", productCategories: ["정수기", "연수기"], visible: true, order: 1, parentId: null, includeProductIds: [], excludeProductIds: [] } as StoreCategory,
      { id: "c2", slug: "air", name: "공기청정기", productCategories: ["공기청정기", "가습기", "제습기", "에어컨"], visible: true, order: 2, parentId: null, includeProductIds: [], excludeProductIds: [] } as StoreCategory,
      { id: "c3", slug: "bidet", name: "비데·의류청정기", productCategories: ["비데", "의류청정기"], visible: true, order: 3, parentId: null, includeProductIds: [], excludeProductIds: [] } as StoreCategory,
      { id: "c4", slug: "bed", name: "매트리스·침대", productCategories: ["매트리스", "침대프레임", "원바디 매트리스"], visible: true, order: 4, parentId: null, includeProductIds: [], excludeProductIds: [] } as StoreCategory,
      { id: "c5", slug: "kitchen", name: "주방가전", productCategories: ["인덕션", "음식물처리기"], visible: true, order: 5, parentId: null, includeProductIds: [], excludeProductIds: [] } as StoreCategory,
      { id: "c6", slug: "massage", name: "안마베드", productCategories: ["안마베드"], visible: true, order: 6, parentId: null, includeProductIds: [], excludeProductIds: [] } as StoreCategory,
    ],
    products: [
      { id: "p1", category: "정수기", visible: true },
      { id: "p2", category: "공기청정기", visible: true },
      { id: "p3", category: "비데", visible: true },
      { id: "p4", category: "매트리스", visible: true },
      { id: "p5", category: "인덕션", visible: true },
      { id: "p6", category: "안마베드", visible: true },
    ],
    banners: [
      {
        id: "b1",
        kind: "hero",
        title: "신제품 출시 배너",
        imageUrl: "/img/b1.png",
        linkUrl: "/event",
        order: 1,
        visible: true,
        endAt: new Date(Date.now() + 86400000).toISOString(),
      } as StoreBanner,
    ],
    now: new Date(),
  };

  it("1. 정상 기본 레이아웃은 이슈 0건", async () => {
    const res = await checkHomeLayout(DEFAULT_HOME_LAYOUT, baseDeps);
    expect(res.issues).toEqual([]);
  });

  it("2. NO_VISIBLE_SECTION: 켜진 섹션이 0개일 때 이슈 발생", async () => {
    const layout = {
      ...DEFAULT_HOME_LAYOUT,
      sections: DEFAULT_HOME_LAYOUT.sections.map((s) => ({ ...s, visible: false })),
    };
    const res = await checkHomeLayout(layout, baseDeps);
    const issue = res.issues.find((i) => i.code === "NO_VISIBLE_SECTION");
    expect(issue).toBeDefined();
    expect(issue?.sectionId).toBe("hero");
  });

  it("3. QUICK_CONSULT_HIDDEN: quickConsult 섹션이 꺼져 있으면 이슈 발생", async () => {
    const layout = {
      ...DEFAULT_HOME_LAYOUT,
      sections: DEFAULT_HOME_LAYOUT.sections.map((s) => (s.id === "quickConsult" ? { ...s, visible: false } : s)),
    };
    const res = await checkHomeLayout(layout, baseDeps);
    const issue = res.issues.find((i) => i.code === "QUICK_CONSULT_HIDDEN");
    expect(issue).toBeDefined();
    expect(issue?.sectionId).toBe("quickConsult");
  });

  it("4. SHORTCUT_CATEGORY_HIDDEN: 바로가기 분류가 비공개(visible: false)면 이슈 발생", async () => {
    const hiddenCats: StoreCategory[] = baseDeps.categories.map((c) =>
      c.id === "c1" ? { ...c, visible: false } : c
    );
    const res = await checkHomeLayout(DEFAULT_HOME_LAYOUT, { ...baseDeps, categories: hiddenCats });
    const issue = res.issues.find((i) => i.code === "SHORTCUT_CATEGORY_HIDDEN");
    expect(issue).toBeDefined();
    expect(issue?.sectionId).toBe("categoryShortcuts");
    expect(issue?.message).toContain("정수기·연수기");
  });

  it("5. SHORTCUT_CATEGORY_EMPTY: 바로가기 칸에 속한 공개 제품이 0개면 이슈 발생", async () => {
    // p1 (정수기) 제거 → 정수기·연수기 그룹 제품 0개
    const prods = baseDeps.products.filter((p) => p.category !== "정수기");
    const res = await checkHomeLayout(DEFAULT_HOME_LAYOUT, { ...baseDeps, products: prods });
    const issue = res.issues.find((i) => i.code === "SHORTCUT_CATEGORY_EMPTY");
    expect(issue).toBeDefined();
    expect(issue?.sectionId).toBe("categoryShortcuts");
    expect(issue?.message).toContain("정수기·연수기");
  });

  it("6. BEST_PRODUCT_HIDDEN: 정상 0건, 숨김 또는 미존재 지정 시 이슈 발생", async () => {
    const normalRes = await checkHomeLayout(DEFAULT_HOME_LAYOUT, baseDeps);
    const bestIssue = normalRes.issues.find((i) => i.code === "BEST_PRODUCT_HIDDEN");
    expect(bestIssue).toBeUndefined();

    const hiddenBestCats: StoreCategory[] = baseDeps.categories.map((c) =>
      c.id === "c1" ? { ...c, bestProductIds: ["p1", "p-hidden", "p-missing"] } : c
    );
    const prods = [
      ...baseDeps.products,
      { id: "p-hidden", category: "정수기", visible: false },
    ];
    const res = await checkHomeLayout(DEFAULT_HOME_LAYOUT, { ...baseDeps, categories: hiddenBestCats, products: prods });
    const issue = res.issues.find((i) => i.code === "BEST_PRODUCT_HIDDEN");
    expect(issue).toBeDefined();
    expect(issue?.sectionId).toBe("best");
    expect(issue?.message).toContain("정수기·연수기");
    expect(issue?.message).toContain("2개");
  });

  it("7. RECOMMEND_PRODUCT_HIDDEN: 지정된 추천 제품이 비공개이거나 없으면 이슈 발생", async () => {
    const layout = {
      ...DEFAULT_HOME_LAYOUT,
      recommendProductIds: ["p1", "p-hidden", "p-missing"],
    };
    const prods = [
      ...baseDeps.products,
      { id: "p-hidden", category: "정수기", visible: false },
    ];
    const res = await checkHomeLayout(layout, { ...baseDeps, products: prods });
    const issues = res.issues.filter((i) => i.code === "RECOMMEND_PRODUCT_HIDDEN");
    expect(issues.length).toBe(2);
    expect(issues.map((i) => i.sectionId)).toEqual(["recommend", "recommend"]);
  });

  it("8. BANNER_EXPIRED: 종료일이 지난 배너가 있으면 이슈 발생", async () => {
    const now = new Date("2026-10-19T12:00:00Z");
    const expiredBanners: StoreBanner[] = [
      {
        id: "b-expired",
        kind: "hero",
        title: "지난 프로모션",
        imageUrl: "/img/exp.png",
        linkUrl: "/event",
        order: 1,
        visible: true,
        endAt: "2026-10-18T23:59:59Z",
      } as StoreBanner,
    ];
    const res = await checkHomeLayout(DEFAULT_HOME_LAYOUT, { ...baseDeps, banners: expiredBanners, now });
    const issue = res.issues.find((i) => i.code === "BANNER_EXPIRED");
    expect(issue).toBeDefined();
    expect(issue?.sectionId).toBe("hero");
    expect(issue?.message).toContain("지난 프로모션");
  });

  it("9. CHECK_UNAVAILABLE: 데이터 조회 실패 시 이슈 발생 및 captureServerError 호출", async () => {
    const monitoringMod = await import("./_core/monitoring.js");
    const spy = vi.spyOn(monitoringMod, "captureServerError").mockResolvedValue(undefined);
    const err = new Error("DB_CONNECTION_FAILED");
    const res = await checkHomeLayout(DEFAULT_HOME_LAYOUT, { ...baseDeps, fetchError: err });
    const issue = res.issues.find((i) => i.code === "CHECK_UNAVAILABLE");
    expect(issue).toBeDefined();
    expect(issue?.sectionId).toBe("*");
    expect(spy).toHaveBeenCalledWith(err, expect.objectContaining({ stage: "homeLayoutCheck.mockFetch" }));
    spy.mockRestore();
  });
});

