import { describe, it, expect, beforeEach, vi } from "vitest";
import { categoryUpsertSchema } from "../shared/storeTypes.js";

const store: Record<string, Record<string, any>> = {};

class StrictMockTx {
  private written = false;

  async get(refOrQuery: any) {
    if (this.written) throw new Error("StrictTxViolation: Read after write is forbidden in transaction");
    if (refOrQuery._isQuery) return refOrQuery.get();
    const [col, id] = refOrQuery._path.split("/");
    const exists = Boolean(store[col]?.[id]);
    return {
      exists,
      id,
      ref: refOrQuery,
      data: () => (exists ? JSON.parse(JSON.stringify(store[col][id])) : undefined),
    };
  }

  set(ref: any, data: any, opts?: any) {
    this.written = true;
    const [col, id] = ref._path.split("/");
    store[col] = store[col] || {};
    const existing = opts?.merge ? store[col][id] || {} : {};
    store[col][id] = { ...existing, ...JSON.parse(JSON.stringify(data)) };
  }
}

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => ({
      where: () => ({
        limit: () => ({
          get: async () => ({ docs: [], empty: true, size: 0 }),
        }),
      }),
      limit: (limitVal = 200) => ({
        get: async () => {
          const col = store[colName] || {};
          const docs = Object.entries(col).slice(0, limitVal).map(([id, d]) => ({
            id,
            ref: { _path: `${colName}/${id}` },
            data: () => JSON.parse(JSON.stringify(d)),
          }));
          return { docs, empty: docs.length === 0, size: docs.length };
        },
      }),
      doc: (docId: string) => ({
        _path: `${colName}/${docId}`,
        id: docId,
        get: async () => {
          const exists = Boolean(store[colName]?.[docId]);
          return {
            exists,
            id: docId,
            data: () => (exists ? JSON.parse(JSON.stringify(store[colName][docId])) : undefined),
          };
        },
        create: async (data: any) => {
          if (store[colName]?.[docId]) {
            const err: any = new Error("ALREADY_EXISTS: Document already exists");
            err.code = 6;
            throw err;
          }
          store[colName] = store[colName] || {};
          store[colName][docId] = JSON.parse(JSON.stringify(data));
        },
      }),
    }),
    runTransaction: async (cb: (tx: StrictMockTx) => Promise<any>) => cb(new StrictMockTx()),
  },
}));

import {
  upsertCategory,
  listCategoryTree,
  resolveCategoryProducts,
} from "./db/storeCategories.js";

describe("store.bestProducts", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
  });

  it("저장 시 중복 제거", async () => {
    await upsertCategory({
      slug: "root-dup",
      name: "대분류중복",
      parentId: null,
      bestProductIds: ["p1", "p2", "p1", "p3", "p2"],
    });

    const saved = store.storeCategories?.["root-dup"];
    expect(saved).toBeDefined();
    expect(saved.bestProductIds).toEqual(["p1", "p2", "p3"]);
  });

  it("6개 지정 시 schema 및 upsertCategory 거부", async () => {
    const sixIds = ["p1", "p2", "p3", "p4", "p5", "p6"];

    // 1) categoryUpsertSchema Zod max(5) 검증
    const parseResult = categoryUpsertSchema.safeParse({
      slug: "root-six",
      name: "대분류6개",
      bestProductIds: sixIds,
    });
    expect(parseResult.success).toBe(false);

    // 2) upsertCategory 직접 호출 시 BAD_REQUEST 거부
    await expect(
      upsertCategory({
        slug: "root-six",
        name: "대분류6개",
        parentId: null,
        bestProductIds: sixIds,
      })
    ).rejects.toThrow("베스트 상품은 최대 5개까지 지정할 수 있습니다.");
  });

  it("하위 분류에 bestProductIds 지정 시 BAD_REQUEST 거부", async () => {
    // 부모 카테고리 시드
    store.storeCategories = {
      "parent-root": { id: "parent-root", slug: "parent-root", name: "상위분류", parentId: null, visible: true },
    };

    // 1) 신규 생성 시 하위 분류에 bestProductIds 지정
    await expect(
      upsertCategory({
        slug: "child-cat-new",
        name: "하위분류신규",
        parentId: "parent-root",
        bestProductIds: ["p1"],
      })
    ).rejects.toThrow("베스트는 최상위 분류에만");

    // 2) 기존 하위 분류 수정 시 bestProductIds 지정
    store.storeCategories["child-cat-existing"] = {
      id: "child-cat-existing",
      slug: "child-cat-existing",
      name: "하위분류기존",
      parentId: "parent-root",
      visible: true,
      bestProductIds: [],
    };

    await expect(
      upsertCategory({
        id: "child-cat-existing",
        slug: "child-cat-existing",
        name: "하위분류수정",
        bestProductIds: ["p1"],
      })
    ).rejects.toThrow("베스트는 최상위 분류에만");
  });

  it("수정 때 미지정이면 기존 bestProductIds 값 유지", async () => {
    store.storeCategories = {
      "root-preserve": {
        id: "root-preserve",
        slug: "root-preserve",
        name: "대분류유지",
        parentId: null,
        visible: true,
        bestProductIds: ["p1", "p2", "p3"],
      },
    };

    // bestProductIds 필드 없이 수정 호출
    await upsertCategory({
      id: "root-preserve",
      slug: "root-preserve",
      name: "대분류유지수정",
    });

    const updated = store.storeCategories["root-preserve"];
    expect(updated.name).toBe("대분류유지수정");
    expect(updated.bestProductIds).toEqual(["p1", "p2", "p3"]);
  });

  it("공개 응답에 bestProductIds 통과 확인", async () => {
    store.storeCategories = {
      "root-public": {
        id: "root-public",
        slug: "root-public",
        name: "공개대분류",
        parentId: null,
        visible: true,
        order: 1,
        bestProductIds: ["p2", "p1"],
      },
    };

    const tree = await listCategoryTree({ includeHidden: true });
    const rootNode = tree.find((n) => n.id === "root-public");
    expect(rootNode).toBeDefined();
    expect(rootNode?.bestProductIds).toEqual(["p2", "p1"]);

    const resolved = resolveCategoryProducts(tree, [
      { id: "p1", category: "water" },
      { id: "p2", category: "water" },
    ]);
    const resolvedRoot = resolved.find((n) => n.id === "root-public");
    expect(resolvedRoot?.bestProductIds).toEqual(["p2", "p1"]);
  });
});
