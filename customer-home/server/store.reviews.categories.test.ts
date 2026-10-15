import { describe, expect, it, vi, beforeEach } from "vitest";

const mockReviewsData = [
  // 정수기 10건
  ...Array.from({ length: 10 }, (_, i) => ({
    id: `rev-water-${String(i + 1).padStart(2, "0")}`,
    productCategory: "정수기",
    rating: 5,
    authorMasked: "김*수",
    body: `정수기 후기 ${i + 1}`,
    isSample: false,
    visible: true,
    createdAt: new Date(Date.UTC(2026, 0, 20 - i, 12, 0, 0)).toISOString(),
  })),
  // 공기청정기 8건
  ...Array.from({ length: 8 }, (_, i) => ({
    id: `rev-air-${String(i + 1).padStart(2, "0")}`,
    productCategory: "공기청정기",
    rating: 5,
    authorMasked: "이*진",
    body: `공기청정기 후기 ${i + 1}`,
    isSample: false,
    visible: true,
    createdAt: new Date(Date.UTC(2026, 0, 15 - i, 10, 0, 0)).toISOString(),
  })),
  // 비데 5건 (비포함 대상)
  ...Array.from({ length: 5 }, (_, i) => ({
    id: `rev-bidet-${String(i + 1).padStart(2, "0")}`,
    productCategory: "비데",
    rating: 5,
    authorMasked: "박*호",
    body: `비데 후기 ${i + 1}`,
    isSample: false,
    visible: true,
    createdAt: new Date(Date.UTC(2026, 0, 25 - i, 9, 0, 0)).toISOString(),
  })),
];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      where: vi.fn(() => ({
        limit: vi.fn(() => ({
          get: vi.fn().mockResolvedValue({
            docs: mockReviewsData.map((d) => ({
              id: d.id,
              data: () => d,
            })),
          }),
        })),
      })),
      limit: vi.fn(() => ({
        get: vi.fn().mockResolvedValue({
          docs: mockReviewsData.map((d) => ({
            id: d.id,
            data: () => d,
          })),
        }),
      })),
    })),
  },
}));

vi.mock("./db/storeCategories.js", () => ({
  listCategoryTree: vi.fn().mockResolvedValue([]),
  resolveCategoryProducts: vi.fn().mockReturnValue([]),
}));

vi.mock("./db/storeBanners.js", () => ({
  listBanners: vi.fn().mockResolvedValue([]),
}));

vi.mock("./db/storeProduct.js", () => ({
  getPublicProduct: vi.fn().mockResolvedValue(null),
}));

vi.mock("./routers/products.js", () => ({
  productsRouter: {
    createCaller: () => ({
      published: vi.fn().mockResolvedValue([]),
    }),
  },
}));

import { listPublicReviews } from "./db/storeReviews.js";
import { appRouter } from "./routers.js";

describe("store.reviews.categories: 대분류 합집합 필터 및 커서 페이징 검증", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("대분류 합집합 필터: categories 목록에 포함된 리뷰만 필터링", async () => {
    const page1 = await listPublicReviews({
      categories: ["정수기", "공기청정기"],
    });

    // 정수기 10 + 공기청정기 8 = 18개 중 12개 반환
    expect(page1.items.length).toBe(12);
    expect(page1.nextCursor).not.toBeNull();

    // 모든 반환 항목의 productCategory가 지정한 두 카테고리 중 하나인지 확인
    for (const r of page1.items) {
      expect(["정수기", "공기청정기"]).toContain(r.productCategory);
      expect(r.productCategory).not.toBe("비데");
    }
  });

  it("커서 다음 페이지도 동일한 대분류 필터 적용", async () => {
    const page1 = await listPublicReviews({
      categories: ["정수기", "공기청정기"],
    });

    expect(page1.nextCursor).not.toBeNull();

    const page2 = await listPublicReviews({
      categories: ["정수기", "공기청정기"],
      cursor: page1.nextCursor!,
    });

    // 18 - 12 = 6개 반환
    expect(page2.items.length).toBe(6);
    expect(page2.nextCursor).toBeNull();

    // 1페이지와 2페이지 간 중복 ID 없음
    const page1Ids = new Set(page1.items.map((i) => i.id));
    for (const r of page2.items) {
      expect(page1Ids.has(r.id)).toBe(false);
      expect(["정수기", "공기청정기"]).toContain(r.productCategory);
      expect(r.productCategory).not.toBe("비데");
    }
  });

  it("tRPC store.reviews 엔드포인트에서 categories 배열 파라미터 정상 동작", async () => {
    const caller = appRouter.createCaller({
      user: null,
      req: { ip: "127.0.0.1", protocol: "https", headers: {} } as any,
      res: {} as any,
    });

    const res = await caller.store.reviews({
      categories: ["정수기"],
    });

    // 정수기 총 10건
    expect(res.items.length).toBe(10);
    expect(res.nextCursor).toBeNull();
    for (const item of res.items) {
      expect(item.productCategory).toBe("정수기");
    }
  });
});
