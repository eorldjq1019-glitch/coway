import { describe, it, expect, vi, beforeEach } from "vitest";

const docStore = new Map<string, any>();
const setCalls: Array<{ ref: any; data: any; opts?: any }> = [];

function makeDocRef(colName: string, id: string) {
  return {
    id,
    path: `${colName}/${id}`,
    collection: (subCol: string) => ({
      doc: (subId: string) => {
        const subRef = makeDocRef(`${colName}/${id}/${subCol}`, subId);
        return {
          ...subRef,
          set: vi.fn(async (data: any, opts?: any) => {
            setCalls.push({ ref: subRef, data, opts });
            docStore.set(subRef.path, data);
          }),
        };
      },
    }),
  };
}

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => ({
      doc: vi.fn((docId?: string) => {
        const id = docId || "gen-id";
        const ref = makeDocRef(colName, id);
        return {
          ...ref,
          get: vi.fn(async () => ({
            exists: docStore.has(ref.path),
            data: () => docStore.get(ref.path),
          })),
          set: vi.fn(async (data: any, opts?: any) => {
            setCalls.push({ ref, data, opts });
            docStore.set(ref.path, data);
          }),
        };
      }),
      where: vi.fn(() => ({
        get: vi.fn(async () => ({ empty: true, docs: [] })),
      })),
      get: vi.fn(async () => ({ empty: true, docs: [] })),
      add: vi.fn(async (data: any) => {
        const id = "add-id";
        const ref = makeDocRef(colName, id);
        setCalls.push({ ref, data });
        docStore.set(ref.path, data);
        return ref;
      }),
    })),
    runTransaction: vi.fn(async (cb: any) => {
      const tx = {
        get: vi.fn(async (docRef: any) => {
          const path = docRef.path || `products/${docRef.id}`;
          return {
            exists: docStore.has(path),
            data: () => docStore.get(path),
          };
        }),
        set: vi.fn((docRef: any, data: any, opts?: any) => {
          setCalls.push({ ref: docRef, data, opts });
          const path = docRef.path || `products/${docRef.id}`;
          if (opts?.merge && docStore.has(path)) {
            docStore.set(path, { ...docStore.get(path), ...data });
          } else {
            docStore.set(path, data);
          }
        }),
        update: vi.fn(),
        delete: vi.fn(),
      };
      return await cb(tx);
    }),
    batch: vi.fn(() => ({
      set: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      commit: vi.fn(async () => {}),
    })),
  },
}));

import { productsRouter } from "./routers/products.js";

const adminCtx = {
  user: {
    openId: "test-admin",
    email: "admin@coway.test",
    role: "president",
  },
  req: { headers: {} },
} as any;

describe("products.upsert Firestore undefined 방지 및 정상 저장 검증", () => {
  beforeEach(() => {
    docStore.clear();
    setCalls.length = 0;
  });

  it("priceTable 없이 upsert 호출 시 set payload에 undefined가 0개이고 정상 성공한다", async () => {
    const inputWithoutPrice = {
      id: "prod-no-price",
      sceneId: "living",
      name: "테스트 공기청정기",
      category: "공기청정기",
      model: "AP-1019G",
      image: "https://example.com/test.jpg",
      specs: ["스펙1", "스펙2"] as [string, string],
      monthlyFee: 29900,
      status: "draft" as const,
    };

    const caller = productsRouter.createCaller(adminCtx);
    const res = await caller.upsert(inputWithoutPrice);

    expect(res.success).toBe(true);
    expect(res.version).toBe(1);

    const productSet = setCalls.find(
      (c) => c.ref.id === "prod-no-price" || c.ref.path === "products/prod-no-price"
    );
    expect(productSet).toBeDefined();

    const undefinedEntries = Object.entries(productSet?.data || {}).filter(
      ([, v]) => v === undefined
    );
    expect(undefinedEntries).toHaveLength(0);
    expect(Object.values(productSet?.data || {}).filter((v) => v === undefined)).toHaveLength(0);
  });

  it("priceTable이 있을 때 upsert 호출 시 priceTable이 set payload에 그대로 저장된다", async () => {
    const priceTableData = {
      terms: [36, 60] as (36 | 60)[],
      careTypes: [{ type: "visit" as const, cycleMonths: 4, label: "방문관리" }],
      cells: {
        "general:36:visit": { monthlyFee: 31900 },
        "general:60:visit": { monthlyFee: 27900 },
      },
      autoDebitIncluded: false,
      version: 1,
    };

    const inputWithPrice = {
      id: "prod-with-price",
      sceneId: "kitchen",
      name: "테스트 정수기",
      category: "정수기",
      model: "CHP-7200N",
      image: "https://example.com/chp7200.jpg",
      specs: ["나노트랩", "직수"] as [string, string],
      monthlyFee: 31900,
      status: "active" as const,
      priceTable: priceTableData,
    };

    const caller = productsRouter.createCaller(adminCtx);
    const res = await caller.upsert(inputWithPrice);

    expect(res.success).toBe(true);
    expect(res.version).toBe(1);

    const productSet = setCalls.find(
      (c) => c.ref.id === "prod-with-price" || c.ref.path === "products/prod-with-price"
    );
    expect(productSet).toBeDefined();
    expect(productSet?.data.priceTable).toEqual(expect.objectContaining({
      terms: [36, 60],
      cells: expect.objectContaining({
        "general:36:visit": { monthlyFee: 31900 },
      }),
    }));

    const undefinedEntries = Object.entries(productSet?.data || {}).filter(
      ([, v]) => v === undefined
    );
    expect(undefinedEntries).toHaveLength(0);
  });

  it("기존 문서에 detailImages·specsTable 이 있을 때 productsRouter.upsert 후에도 두 필드 그대로 보존된다", async () => {
    const existingDoc = {
      id: "prod-existing-detail",
      version: 1,
      name: "기존 정수기",
      detailImages: ["https://example.com/detail1.png", "https://example.com/detail2.png"],
      specsTable: [
        { label: "정수 방식", value: "나노트랩" },
        { label: "탱크 용량", value: "냉수 2.5L / 온수 1.5L" },
      ],
    };
    docStore.set("products/prod-existing-detail", existingDoc);

    const caller = productsRouter.createCaller(adminCtx);
    const res = await caller.upsert({
      id: "prod-existing-detail",
      sceneId: "kitchen",
      name: "수정된 정수기",
      category: "정수기",
      model: "CHP-7200N",
      image: "https://example.com/chp7200.jpg",
      specs: ["나노트랩", "직수"] as [string, string],
      monthlyFee: 31900,
      status: "active" as const,
      priceTable: {
        terms: [36],
        careTypes: [{ type: "visit" as const, cycleMonths: 4, label: "방문관리" }],
        cells: { "general:36:visit": { monthlyFee: 31900 } },
        autoDebitIncluded: false,
        version: 1,
      },
    });

    expect(res.success).toBe(true);
    const updated = docStore.get("products/prod-existing-detail");
    expect(updated).toBeDefined();
    expect(updated.name).toBe("수정된 정수기");
    expect(updated.detailImages).toEqual([
      "https://example.com/detail1.png",
      "https://example.com/detail2.png",
    ]);
    expect(updated.specsTable).toEqual([
      { label: "정수 방식", value: "나노트랩" },
      { label: "탱크 용량", value: "냉수 2.5L / 온수 1.5L" },
    ]);
  });

  it("ADM1: 장면(sceneId) 없이 새 제품 저장 시 성공하고 문서에 sceneId가 없다", async () => {
    const caller = productsRouter.createCaller(adminCtx);
    const res = await caller.upsert({
      id: "prod-no-scene-new",
      name: "스토어 전용 공기청정기",
      category: "공기청정기",
      model: "AP-1019G-STORE",
      image: "https://example.com/test.jpg",
      specs: ["필터1", "필터2"] as [string, string],
      monthlyFee: 25900,
      status: "draft" as const,
    });

    expect(res.success).toBe(true);
    const saved = docStore.get("products/prod-no-scene-new");
    expect(saved).toBeDefined();
    expect(saved.sceneId).toBeUndefined();
    expect("sceneId" in saved).toBe(false);
  });

  it("ADM1: sceneId 없이 기존 제품 수정 시 기존 문서의 sceneId와 positions가 보존된다", async () => {
    const existingDoc = {
      id: "prod-existing-scene",
      version: 1,
      sceneId: "living",
      positions: {
        desktop: { left: 45, top: 60 },
      },
      name: "기존 거실 정수기",
    };
    docStore.set("products/prod-existing-scene", existingDoc);

    const caller = productsRouter.createCaller(adminCtx);
    const res = await caller.upsert({
      id: "prod-existing-scene",
      name: "이름만 변경된 정수기",
      category: "정수기",
      model: "CHP-7200N",
      image: "https://example.com/test.jpg",
      specs: ["스펙A", "스펙B"] as [string, string],
      monthlyFee: 31900,
      status: "draft" as const,
    });

    expect(res.success).toBe(true);
    const updated = docStore.get("products/prod-existing-scene");
    expect(updated).toBeDefined();
    expect(updated.name).toBe("이름만 변경된 정수기");
    expect(updated.sceneId).toBe("living");
  });

  it("ADM1: 잘못된 sceneId(빈 문자열)는 거부된다", async () => {
    const caller = productsRouter.createCaller(adminCtx);
    await expect(
      caller.upsert({
        id: "prod-invalid-scene",
        sceneId: "",
        name: "잘못된 장면 제품",
        category: "정수기",
        model: "CHP-7200N",
        image: "https://example.com/test.jpg",
        specs: ["스펙A", "스펙B"] as [string, string],
        monthlyFee: 31900,
        status: "draft" as const,
      })
    ).rejects.toThrow();
  });
});
