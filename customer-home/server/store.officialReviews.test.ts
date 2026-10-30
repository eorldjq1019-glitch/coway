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

import { applyOfficialReplacement, listPublicReviews } from "./db/storeReviews.js";
import type { StoreReview } from "../shared/storeTypes.js";

describe("store.officialReviews", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
  });

  describe("applyOfficialReplacement (순수 함수)", () => {
    it("우리 0 · 본사몰 5 → 5개 그대로 반환", () => {
      const reviews: StoreReview[] = [
        { id: "off-1", source: "coway.com", createdAt: "2026-01-01T00:00:00Z" } as any,
        { id: "off-2", source: "coway.com", createdAt: "2026-01-02T00:00:00Z" } as any,
        { id: "off-3", source: "coway.com", createdAt: "2026-01-03T00:00:00Z" } as any,
        { id: "off-4", source: "coway.com", createdAt: "2026-01-04T00:00:00Z" } as any,
        { id: "off-5", source: "coway.com", createdAt: "2026-01-05T00:00:00Z" } as any,
      ];
      const res = applyOfficialReplacement(reviews);
      expect(res.map((r) => r.id)).toEqual(["off-1", "off-2", "off-3", "off-4", "off-5"]);
    });

    it("우리 2 · 본사몰 5 → 본사몰 3 (가장 오래된 2개 제외) + 우리 2", () => {
      const reviews: StoreReview[] = [
        { id: "own-1", source: "own", createdAt: "2026-01-10T00:00:00Z" } as any,
        { id: "off-1", source: "coway.com", createdAt: "2026-01-01T00:00:00Z" } as any,
        { id: "off-2", source: "coway.com", createdAt: "2026-01-02T00:00:00Z" } as any,
        { id: "own-2", source: "own", createdAt: "2026-01-11T00:00:00Z" } as any,
        { id: "off-3", source: "coway.com", createdAt: "2026-01-03T00:00:00Z" } as any,
        { id: "off-4", source: "coway.com", createdAt: "2026-01-04T00:00:00Z" } as any,
        { id: "off-5", source: "coway.com", createdAt: "2026-01-05T00:00:00Z" } as any,
      ];
      const res = applyOfficialReplacement(reviews);
      // 가장 오래된 off-1, off-2가 빠지고 원래 순서 유지
      expect(res.map((r) => r.id)).toEqual(["own-1", "own-2", "off-3", "off-4", "off-5"]);
    });

    it("우리 7 · 본사몰 5 → 본사몰 0 (본사몰 전부 대체됨)", () => {
      const reviews: StoreReview[] = [
        ...Array.from({ length: 5 }, (_, i) => ({
          id: `off-${i + 1}`,
          source: "coway.com",
          createdAt: `2026-01-0${i + 1}T00:00:00Z`,
        })) as any,
        ...Array.from({ length: 7 }, (_, i) => ({
          id: `own-${i + 1}`,
          source: "own",
          createdAt: `2026-02-0${i + 1}T00:00:00Z`,
        })) as any,
      ];
      const res = applyOfficialReplacement(reviews);
      expect(res.filter((r) => r.source === "coway.com")).toHaveLength(0);
      expect(res.filter((r) => r.source !== "coway.com")).toHaveLength(7);
    });
  });

  describe("listPublicReviews 통합 동작", () => {
    it("listPublicReviews 에 productId 주면 그 제품 리뷰만 필터링", async () => {
      store.storeReviews = {
        r1: { id: "r1", productId: "p-100", isSample: false, visible: true, createdAt: "2026-03-01T00:00:00Z" },
        r2: { id: "r2", productId: "p-200", isSample: false, visible: true, createdAt: "2026-03-02T00:00:00Z" },
      };

      const res = await listPublicReviews({ productId: "p-100" });
      expect(res.items).toHaveLength(1);
      expect(res.items[0].id).toBe("r1");
    });

    it("임시 리뷰 (isSample: true)는 여전히 0건 조회", async () => {
      store.storeReviews = {
        sample1: {
          id: "sample1",
          source: "coway.com",
          isSample: true,
          visible: true,
          createdAt: "2026-01-01T00:00:00Z",
        },
      };

      const res = await listPublicReviews();
      expect(res.items).toHaveLength(0);
    });

    it("대체 규칙이 카테고리 필터 전에 적용됨 (다른 카테고리 우리 리뷰도 본사몰 후기를 줄임)", async () => {
      // 정수기 본사몰 2건, 공기청정기 우리 리뷰 1건
      store.storeReviews = {
        off1: {
          id: "off1",
          source: "coway.com",
          productCategory: "정수기",
          isSample: false,
          visible: true,
          createdAt: "2026-01-01T00:00:00Z",
        },
        off2: {
          id: "off2",
          source: "coway.com",
          productCategory: "정수기",
          isSample: false,
          visible: true,
          createdAt: "2026-01-02T00:00:00Z",
        },
        ownAir: {
          id: "ownAir",
          source: "own",
          productCategory: "공기청정기",
          isSample: false,
          visible: true,
          createdAt: "2026-01-03T00:00:00Z",
        },
      };

      // 전체에서 우리 리뷰가 1건이므로 가장 오래된 off1이 빠짐
      // 정수기 카테고리로 필터링 조회했을 때 off2만 나와야 함 (off1은 이미 대체되어 제외됨)
      const res = await listPublicReviews({ category: "정수기" });
      expect(res.items).toHaveLength(1);
      expect(res.items[0].id).toBe("off2");
    });
  });
});
