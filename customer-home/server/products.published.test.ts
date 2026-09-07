import { describe, it, expect, vi, beforeEach } from "vitest";
import { productsRouter } from "./routers/products.js";
import { invalidateCatalogCache } from "./db/catalogMutations.js";

const mockProducts: any[] = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      if (colName === "products") {
        return {
          get: vi.fn(async () => ({
            empty: mockProducts.length === 0,
            docs: mockProducts.map((p) => ({
              id: p.id,
              data: () => ({ ...p }),
            })),
          })),
        };
      }
      return {
        get: vi.fn(async () => ({ empty: true, docs: [] })),
      };
    }),
    runTransaction: vi.fn(async (cb) => cb({ get: vi.fn(), set: vi.fn(), update: vi.fn() })),
    batch: vi.fn(() => ({ delete: vi.fn(), set: vi.fn(), commit: vi.fn() })),
  },
}));

describe("products.published endpoint", () => {
  beforeEach(async () => {
    mockProducts.length = 0;
    await invalidateCatalogCache();
  });

  it("1. monthlyFee === null and variants[0].colorName === '화이트' are preserved in payload", async () => {
    mockProducts.push({
      id: "mf-p-cff6d970",
      sceneId: "bedroom",
      name: "의류청정기 에어드레서",
      category: "의류청정기",
      model: "DF-60T",
      manufacturerModelNumber: "DF-60T",
      monthlyFee: null,
      source: "manifest",
      visible: true,
      sortOrder: 1,
      variants: [
        {
          id: "v-df60-w",
          modelCode: "DF-60T",
          colorName: "화이트",
          thumbUrl: "https://r2.coway.test/df60-white.webp",
          imageUrl: "https://r2.coway.test/df60-white.full.webp",
        },
      ],
    });

    const caller = productsRouter.createCaller({} as any);
    const result = await caller.published();

    const target = result.find((p) => p.id === "mf-p-cff6d970");
    expect(target).toBeDefined();
    expect(target?.monthlyFee).toBeNull();
    expect(target?.variants).toHaveLength(1);
    expect(target?.variants[0].colorName).toBe("화이트");
    expect(target?.variants[0].thumbUrl).toBe("https://r2.coway.test/df60-white.webp");
    expect(target?.variants[0].imageUrl).toBe("https://r2.coway.test/df60-white.full.webp");
  });

  it("2. category alias resolves '의류관리기' to '의류청정기' (published count of 의류관리기 is 0)", async () => {
    mockProducts.push(
      {
        id: "prod-style-legacy",
        sceneId: "bedroom",
        name: "기존 의류관리기",
        category: "의류관리기",
        model: "FAD-01S",
        monthlyFee: 35000,
        source: "default",
        visible: true,
        sortOrder: 2,
      },
      {
        id: "prod-water-01",
        sceneId: "kitchen",
        name: "아이콘 정수기",
        category: "정수기",
        model: "CHP-7211N",
        monthlyFee: 31900,
        source: "default",
        visible: true,
        sortOrder: 1,
      }
    );

    const caller = productsRouter.createCaller({} as any);
    const result = await caller.published();

    const uiryuGwanriCount = result.filter((p) => p.category === "의류관리기").length;
    expect(uiryuGwanriCount).toBe(0);

    const target = result.find((p) => p.id === "prod-style-legacy");
    expect(target?.category).toBe("의류청정기");
  });

  it("3. deduplicates default and manifest products with duplicate model (0 duplicates, price copied)", async () => {
    mockProducts.push(
      {
        id: "default-p1",
        sceneId: "living",
        name: "노블 공기청정기 (기본)",
        category: "공기청정기",
        model: "AP-2021A",
        manufacturerModelNumber: "AP-2021A",
        monthlyFee: 38900,
        rentalPlans: { "36": 38900, "60": 33900 },
        source: "default",
        visible: true,
        sortOrder: 1,
      },
      {
        id: "mf-p-ap2021a",
        sceneId: "living",
        name: "노블 공기청정기 (매니페스트)",
        category: "공기청정기",
        model: "AP-2021A",
        manufacturerModelNumber: "AP-2021A",
        monthlyFee: null,
        source: "manifest",
        visible: true,
        sortOrder: 2,
        variants: [
          {
            id: "v-ap-silver",
            modelCode: "AP-2021A",
            colorName: "실버",
            thumbUrl: "https://r2.coway.test/ap-silver.webp",
            imageUrl: "https://r2.coway.test/ap-silver.full.webp",
          },
        ],
      }
    );

    const caller = productsRouter.createCaller({} as any);
    const result = await caller.published();

    const apModels = result.filter((p) => p.model === "AP-2021A");
    expect(apModels).toHaveLength(1);

    const surviving = apModels[0];
    expect(surviving.id).toBe("mf-p-ap2021a");
    expect(surviving.monthlyFee).toBe(38900);
    expect(surviving.variants).toHaveLength(1);
    expect(surviving.variants[0].colorName).toBe("실버");
    expect(surviving.variants[0].imageUrl).toBe("https://r2.coway.test/ap-silver.full.webp");
  });
});
