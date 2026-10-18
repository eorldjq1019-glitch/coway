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

describe("products.upsert detailImages 및 specsTable 필드 검증", () => {
  beforeEach(() => {
    docStore.clear();
    setCalls.length = 0;
  });

  const baseInput = {
    id: "prod-detail-test",
    sceneId: "living",
    name: "테스트 정수기",
    category: "정수기",
    model: "CP-001",
    image: "https://example.com/test.jpg",
    specs: ["스펙1", "스펙2"] as [string, string],
    monthlyFee: 29900,
    status: "draft" as const,
  };

  it("1. 두 필드 저장: detailImages와 specsTable이 올바르게 전달되면 Firestore에 정상 저장된다", async () => {
    const caller = productsRouter.createCaller(adminCtx);
    const detailImages = [
      "https://cdn.coway.com/detail1.png",
      "https://cdn.coway.com/detail2.png",
    ];
    const specsTable = [
      { label: "정수 방식", value: "나노트랩" },
      { label: "용량", value: "냉수 1.5L" },
    ];

    const res = await caller.upsert({
      ...baseInput,
      detailImages,
      specsTable,
    });

    expect(res.success).toBe(true);

    const savedDoc = docStore.get("products/prod-detail-test");
    expect(savedDoc).toBeDefined();
    expect(savedDoc.detailImages).toEqual(detailImages);
    expect(savedDoc.specsTable).toEqual(specsTable);
  });

  it("2. http 이미지 거부: detailImages에 https://가 아닌 http:// URL이 포함되면 Zod 검증 실패한다", async () => {
    const caller = productsRouter.createCaller(adminCtx);
    const insecureInput = {
      ...baseInput,
      detailImages: ["http://insecure.coway.com/detail1.png"],
    };

    await expect(caller.upsert(insecureInput as any)).rejects.toThrow();
  });

  it("3. 61행 거부: specsTable 행이 60개를 초과하면 Zod 검증 실패한다", async () => {
    const caller = productsRouter.createCaller(adminCtx);
    const excessiveSpecs = Array.from({ length: 61 }, (_, i) => ({
      label: `항목${i + 1}`,
      value: `값${i + 1}`,
    }));

    const excessiveInput = {
      ...baseInput,
      specsTable: excessiveSpecs,
    };

    await expect(caller.upsert(excessiveInput as any)).rejects.toThrow();
  });

  it("4. 입력에 두 필드가 없으면 기존 값 보존: merge 저장 시 기존 detailImages, detailImagesMobile, specsTable이 유지된다", async () => {
    const caller = productsRouter.createCaller(adminCtx);
    const targetId = "prod-preserve-1";

    // 1단계: 기존 데이터(detailImages, specsTable 포함) 저장 후 detailImagesMobile 추가
    await caller.upsert({
      ...baseInput,
      id: targetId,
      detailImages: ["https://cdn.coway.com/existing.png"],
      specsTable: [{ label: "기존항목", value: "기존값" }],
    });
    docStore.get(`products/${targetId}`).detailImagesMobile = ["https://cdn.coway.com/existing-m.png"];

    const firstSave = docStore.get(`products/${targetId}`);
    expect(firstSave.detailImages).toEqual(["https://cdn.coway.com/existing.png"]);
    expect(firstSave.detailImagesMobile).toEqual(["https://cdn.coway.com/existing-m.png"]);
    expect(firstSave.specsTable).toEqual([{ label: "기존항목", value: "기존값" }]);

    // 2단계: detailImages와 specsTable을 전달하지 않고 upsert 호출 (생략)
    await caller.upsert({
      ...baseInput,
      id: targetId,
      name: "수정된 정수기 이름",
    });

    const secondSave = docStore.get(`products/${targetId}`);
    expect(secondSave.name).toBe("수정된 정수기 이름");
    expect(secondSave.detailImages).toEqual(["https://cdn.coway.com/existing.png"]);
    expect(secondSave.detailImagesMobile).toEqual(["https://cdn.coway.com/existing-m.png"]);
    expect(secondSave.specsTable).toEqual([{ label: "기존항목", value: "기존값" }]);
  });

});
