import { describe, it, expect, beforeEach, vi } from "vitest";

const mockProductsDb: Record<string, any> = {};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => ({
      get: async () => {
        if (colName === "products") {
          const docs = Object.entries(mockProductsDb).map(([id, data]) => ({
            id,
            data: () => ({ ...data }),
          }));
          return { docs };
        }
        return { docs: [] };
      },
    }),
  },
}));

import { listAllAdminProducts, invalidateCatalogCache } from "./db/catalog.js";
import { appRouter } from "./routers.js";

describe("catalogFieldPassThrough (HOT3)", () => {
  beforeEach(async () => {
    for (const key of Object.keys(mockProductsDb)) {
      delete mockProductsDb[key];
    }
    await invalidateCatalogCache();
  });

  const fullFields = {
    name: "아이콘 얼음정수기",
    category: "정수기",
    model: "CHPI-7400N",
    monthlyFee: 49900,
    visible: true,
    sortOrder: 1,
    priceTable: { terms: [36, 60], cells: [{ term: 36, monthlyFee: 49900 }] },
    promotions: [{ id: "promo-1", name: "신규 렌탈 프로모션" }],
    detailImages: ["https://cdn.coway.test/detail1.jpg", "https://cdn.coway.test/detail2.jpg"],
    detailImagesMobile: ["https://cdn.coway.test/detail-m.jpg"],
    specsTable: [{ label: "정수방식", value: "RO 멤브레인" }],
    sceneImages: { living: "https://cdn.coway.test/scene1.jpg" },
    dimensions: { widthMm: 240, heightMm: 470, depthMm: 480 },
  };

  it("1. 제품 문서에 7개 필드가 있으면 listAllAdminProducts 결과에 7개 모두 같은 값으로 전달된다", async () => {
    mockProductsDb["prod-full"] = { ...fullFields };

    const adminList = await listAllAdminProducts();
    const target = adminList.find((p) => p.id === "prod-full");
    expect(target).toBeDefined();

    expect(target?.priceTable).toEqual(fullFields.priceTable);
    expect(target?.promotions).toEqual(fullFields.promotions);
    expect(target?.detailImages).toEqual(fullFields.detailImages);
    expect(target?.detailImagesMobile).toEqual(fullFields.detailImagesMobile);
    expect(target?.specsTable).toEqual(fullFields.specsTable);
    expect(target?.sceneImages).toEqual(fullFields.sceneImages);
    expect(target?.dimensions).toEqual(fullFields.dimensions);
  });

  it("2. 제품 문서에 필드가 없으면 결과에 해당 키가 존재하지 않는다 (undefined 키 없음)", async () => {
    mockProductsDb["prod-minimal"] = {
      name: "기본 정수기",
      category: "정수기",
      model: "P-001",
      monthlyFee: 19900,
      visible: true,
      sortOrder: 2,
    };

    const adminList = await listAllAdminProducts();
    const target = adminList.find((p) => p.id === "prod-minimal");
    expect(target).toBeDefined();

    expect(Object.prototype.hasOwnProperty.call(target, "priceTable")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(target, "promotions")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(target, "detailImages")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(target, "detailImagesMobile")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(target, "specsTable")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(target, "sceneImages")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(target, "dimensions")).toBe(false);
  });

  it("3. products.published 응답에는 priceTable, promotions는 유지되고 detailImages, specsTable, sceneImages는 제외된다", async () => {
    mockProductsDb["prod-full"] = { ...fullFields };

    const caller = appRouter.createCaller({
      user: null,
      req: {} as any,
      res: {} as any,
    });

    const published = await caller.products.published();
    const target = published.find((p: any) => p.id === "prod-full");
    expect(target).toBeDefined();

    // priceTable, promotions는 유지
    expect(target.priceTable).toEqual(fullFields.priceTable);
    expect(target.promotions).toEqual(fullFields.promotions);

    // detailImages, specsTable, sceneImages는 제외
    expect(Object.prototype.hasOwnProperty.call(target, "detailImages")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(target, "specsTable")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(target, "sceneImages")).toBe(false);
  });


});
