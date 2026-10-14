import { describe, it, expect, beforeEach, vi } from "vitest";
import { TRPCError } from "@trpc/server";

const store: Record<string, Record<string, any>> = {};
let writeCount = 0;

class StrictMockTx {
  private written = false;

  async get(refOrQuery: any) {
    if (this.written) {
      throw new Error("StrictTxViolation: Read after write is forbidden in transaction");
    }
    if (refOrQuery._isQuery) {
      return refOrQuery.get();
    }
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
    writeCount++;
    const [col, id] = ref._path.split("/");
    store[col] = store[col] || {};
    const existing = opts?.merge ? store[col][id] || {} : {};
    store[col][id] = { ...existing, ...JSON.parse(JSON.stringify(data)) };
  }

  update(ref: any, data: any) {
    this.written = true;
    writeCount++;
    const [col, id] = ref._path.split("/");
    store[col] = store[col] || {};
    const existing = store[col][id] || {};
    store[col][id] = { ...existing, ...JSON.parse(JSON.stringify(data)) };
  }
}

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      const queryObj = (filters: Array<{ field: string; op: string; val: any }> = [], limitVal = 200) => ({
        _isQuery: true,
        where: (f: string, op: string, v: any) => queryObj([...filters, { field: f, op, val: v }], limitVal),
        limit: (n: number) => queryObj(filters, n),
        get: async () => {
          const col = store[colName] || {};
          let entries = Object.entries(col);
          for (const { field, val } of filters) {
            entries = entries.filter(([_, d]) => (d[field] ?? null) === (val ?? null));
          }
          const docs = entries.slice(0, limitVal).map(([id, d]) => ({
            id,
            ref: { _path: `${colName}/${id}` },
            data: () => JSON.parse(JSON.stringify(d)),
          }));
          return {
            docs,
            empty: docs.length === 0,
            size: docs.length,
          };
        },
      });

      return {
        ...queryObj(),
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
            writeCount++;
            store[colName] = store[colName] || {};
            store[colName][docId] = JSON.parse(JSON.stringify(data));
          },
          set: async (data: any, opts?: any) => {
            writeCount++;
            store[colName] = store[colName] || {};
            const existing = opts?.merge ? store[colName][docId] || {} : {};
            store[colName][docId] = { ...existing, ...JSON.parse(JSON.stringify(data)) };
          },
          delete: async () => {
            writeCount++;
            if (store[colName]) delete store[colName][docId];
          },
        }),
      };
    },
    runTransaction: async (cb: (tx: StrictMockTx) => Promise<any>) => {
      const tx = new StrictMockTx();
      return cb(tx);
    },
  },
}));

import {
  listCategoryTree,
  resolveCategoryProducts,
  upsertCategory,
  deleteCategory,
  reorderCategories,
} from "./db/storeCategories.js";

describe("storeCategories", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    writeCount = 0;
  });

  it("엄격 tx 자체 검사: 쓰기 뒤 읽기 시 StrictTxViolation 에러 발생", async () => {
    const tx = new StrictMockTx();
    tx.set({ _path: "storeCategories/c1" }, { name: "test" });
    await expect(tx.get({ _path: "storeCategories/c1" })).rejects.toThrow(
      "StrictTxViolation: Read after write is forbidden in transaction"
    );
  });

  it("트리 구성 및 숨김 카테고리 제외/포함 확인", async () => {
    store.storeCategories = {
      root1: { slug: "root1", name: "대분류1", parentId: null, order: 0, visible: true },
      root2: { slug: "root2", name: "대분류2", parentId: null, order: 1, visible: false },
      sub1: { slug: "sub1", name: "소분류1", parentId: "root1", order: 0, visible: true },
      sub2: { slug: "sub2", name: "소분류2", parentId: "root1", order: 1, visible: false },
    };

    const publicTree = await listCategoryTree({ includeHidden: false });
    expect(publicTree).toHaveLength(1);
    expect(publicTree[0].slug).toBe("root1");
    expect(publicTree[0].children).toHaveLength(1);
    expect(publicTree[0].children[0].slug).toBe("sub1");

    const adminTree = await listCategoryTree({ includeHidden: true });
    expect(adminTree).toHaveLength(2);
    const r1 = adminTree.find((r) => r.slug === "root1");
    expect(r1?.children).toHaveLength(2);
  });

  it("제품 매핑 규칙: include, exclude 및 대분류 합집합", () => {
    const tree: any = [
      {
        id: "root1",
        slug: "root1",
        name: "정수기",
        parentId: null,
        productCategories: [],
        includeProductIds: [],
        excludeProductIds: [],
        children: [
          {
            id: "sub1",
            slug: "sub1",
            parentId: "root1",
            productCategories: ["정수기"],
            includeProductIds: ["p-inc"],
            excludeProductIds: ["p-exc"],
            children: [],
          },
          {
            id: "sub2",
            slug: "sub2",
            parentId: "root1",
            productCategories: ["연수기"],
            includeProductIds: [],
            excludeProductIds: [],
            children: [],
          },
        ],
      },
    ];

    const products = [
      { id: "p1", category: "정수기", sortOrder: 1 },
      { id: "p-exc", category: "정수기", sortOrder: 2 },
      { id: "p-inc", category: "기타", sortOrder: 3 },
      { id: "p2", category: "연수기", sortOrder: 4 },
      { id: "p3", category: "공기청정기", sortOrder: 5 },
    ];

    const resolved = resolveCategoryProducts(tree, products);
    const sub1 = resolved[0].children[0];
    expect(sub1.productIds).toContain("p1");
    expect(sub1.productIds).toContain("p-inc");
    expect(sub1.productIds).not.toContain("p-exc");
    expect(sub1.productIds).not.toContain("p2");

    const root = resolved[0];
    expect(root.productIds).toContain("p1");
    expect(root.productIds).toContain("p-inc");
    expect(root.productIds).toContain("p2");
    expect(root.productIds).not.toContain("p3");
  });

  it("slug 수정 거부: id가 있는 상태에서 slug 변경 시도 시 BAD_REQUEST", async () => {
    store.storeCategories = {
      water: { id: "water", slug: "water", name: "물" },
    };

    await expect(
      upsertCategory({ id: "water", slug: "water-changed", name: "물2" })
    ).rejects.toThrowError(TRPCError);
  });

  it("3단 카테고리 거부: 부모의 parentId가 null이 아니면 BAD_REQUEST", async () => {
    store.storeCategories = {
      root: { id: "root", slug: "root", parentId: null },
      sub: { id: "sub", slug: "sub", parentId: "root" },
    };

    await expect(
      upsertCategory({ slug: "sub-sub", name: "3단계", parentId: "sub" })
    ).rejects.toThrowError(TRPCError);
  });

  it("하위 있는 삭제 거부 및 쓰기 0건", async () => {
    store.storeCategories = {
      root: { id: "root", slug: "root", parentId: null },
      sub: { id: "sub", slug: "sub", parentId: "root" },
    };

    await expect(deleteCategory("root")).rejects.toThrow("하위 칸을 먼저 옮기거나 지우세요");
    expect(writeCount).toBe(0);
    expect(store.storeCategories.root).toBeDefined();
  });

  it("reorder 성공: 같은 parentId의 모든 문서를 한 트랜잭션으로 순서 갱신", async () => {
    store.storeCategories = {
      c1: { id: "c1", parentId: null, order: 0 },
      c2: { id: "c2", parentId: null, order: 1 },
      c3: { id: "c3", parentId: null, order: 2 },
    };

    const res = await reorderCategories(null, ["c3", "c1", "c2"]);
    expect(res.success).toBe(true);
    expect(store.storeCategories.c3.order).toBe(0);
    expect(store.storeCategories.c1.order).toBe(1);
    expect(store.storeCategories.c2.order).toBe(2);
  });

  it("reorder 집합 불일치 CONFLICT 및 쓰기 0건", async () => {
    store.storeCategories = {
      c1: { id: "c1", parentId: null, order: 0 },
      c2: { id: "c2", parentId: null, order: 1 },
    };

    await expect(reorderCategories(null, ["c1"])).rejects.toThrow(
      "목록이 바뀌었습니다. 새로고침 후 다시 시도하세요"
    );
    expect(writeCount).toBe(0);
  });
});
