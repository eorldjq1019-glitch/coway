import { describe, it, expect, beforeEach, vi } from "vitest";

const store: Record<string, Record<string, any>> = {};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      const queryObj = (filters: Array<{ field: string; op: string; val: any }> = [], limitVal = 300) => ({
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
          return { docs, empty: docs.length === 0, size: docs.length };
        },
      });

      return {
        ...queryObj(),
        doc: (docId: string) => ({
          _path: `${colName}/${docId}`,
          id: docId,
          delete: async () => {
            if (store[colName]) delete store[colName][docId];
          },
        }),
      };
    },
  },
}));

import { listPublicReviews } from "./db/storeReviews.js";

describe("storeReviews", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
  });

  it("isSample true 10개 + 실제 2개 → 공개 2개만 반환", async () => {
    store.storeReviews = {};
    for (let i = 1; i <= 10; i++) {
      store.storeReviews[`sample-${i}`] = {
        id: `sample-${i}`,
        isSample: true,
        visible: true,
        productCategory: "정수기",
        createdAt: `2026-10-0${i}T00:00:00.000Z`,
      };
    }
    store.storeReviews["real-1"] = {
      id: "real-1",
      isSample: false,
      visible: true,
      productCategory: "정수기",
      createdAt: "2026-10-11T00:00:00.000Z",
    };
    store.storeReviews["real-2"] = {
      id: "real-2",
      isSample: false,
      visible: true,
      productCategory: "정수기",
      createdAt: "2026-10-12T00:00:00.000Z",
    };

    const res = await listPublicReviews();
    expect(res.items).toHaveLength(2);
    expect(res.items.map((r) => r.id)).toEqual(["real-2", "real-1"]);
    expect(res.items.some((r) => r.isSample)).toBe(false);
  });

  it("visible 누락 문서 및 visible: false 문서 제외, visible: true 만 반환", async () => {
    store.storeReviews = {
      r1: { id: "r1", isSample: false, visible: true, createdAt: "2026-10-10T00:00:00Z" },
      r2: { id: "r2", isSample: false, visible: false, createdAt: "2026-10-09T00:00:00Z" },
      r3: { id: "r3", isSample: false, createdAt: "2026-10-08T00:00:00Z" }, // visible 누락
    };

    const res = await listPublicReviews();
    expect(res.items).toHaveLength(1);
    expect(res.items[0].id).toBe("r1");
  });

  it("동일 createdAt 2건이 페이지 경계에 걸려도 복합 커서로 중복 및 누락 없이 페이지네이션", async () => {
    // 15개 실제 공개 리뷰 생성
    store.storeReviews = {};
    for (let i = 1; i <= 15; i++) {
      const id = `rev-${String(i).padStart(2, "0")}`;
      // 11번과 12번이 경계 (12개 제한) — 11번, 12번, 13번에 동일한 createdAt 부여
      const createdAt =
        i >= 11 && i <= 13
          ? "2026-10-10T12:00:00.000Z"
          : `2026-10-${String(20 - i).padStart(2, "0")}T00:00:00.000Z`;

      store.storeReviews[id] = {
        id,
        isSample: false,
        visible: true,
        productCategory: "정수기",
        createdAt,
      };
    }

    // 1페이지 (12개)
    const page1 = await listPublicReviews();
    expect(page1.items).toHaveLength(12);
    expect(page1.nextCursor).not.toBeNull();

    // 2페이지 (남은 3개)
    const page2 = await listPublicReviews({ cursor: page1.nextCursor! });
    expect(page2.items).toHaveLength(3);
    expect(page2.nextCursor).toBeNull();

    const allIds = [...page1.items.map((r) => r.id), ...page2.items.map((r) => r.id)];
    expect(allIds).toHaveLength(15);
    const uniqueIds = new Set(allIds);
    expect(uniqueIds.size).toBe(15);
  });
});
