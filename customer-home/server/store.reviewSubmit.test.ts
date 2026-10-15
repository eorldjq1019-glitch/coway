import { describe, it, expect, beforeEach, vi } from "vitest";
import { TRPCError } from "@trpc/server";

const store: Record<string, Record<string, any>> = {};

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "mock-server-timestamp" },
  Timestamp: { fromDate: (d: Date) => d },
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      const queryObj = (filters: Array<{ field: string; op: string; val: any }> = [], limitVal = 1000) => ({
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
          get: async () => {
            const exists = Boolean(store[colName]?.[docId]);
            return {
              exists,
              id: docId,
              data: () => (exists ? JSON.parse(JSON.stringify(store[colName][docId])) : undefined),
            };
          },
          update: async (patch: any) => {
            if (!store[colName] || !store[colName][docId]) {
              throw new Error("NOT_FOUND");
            }
            store[colName][docId] = { ...store[colName][docId], ...patch };
          },
          delete: async () => {
            if (store[colName]) delete store[colName][docId];
          },
        }),
        add: async (data: any) => {
          if (!store[colName]) store[colName] = {};
          const id = `doc-${Math.random().toString(36).slice(2, 9)}`;
          store[colName][id] = { ...data, id };
          return { id };
        },
      };
    },
  },
}));

import { submitPendingReview, moderateReview } from "./db/storeReviewSubmit.js";
import { listPublicReviews } from "./db/storeReviews.js";
import { storeRouter } from "./routers/storeRouter.js";

describe("storeReviewSubmit", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    store.products = {
      "prod-water": {
        id: "prod-water",
        name: "아이콘 정수기 2",
        category: "정수기",
        visible: true,
      },
      "prod-massage-bed": {
        id: "prod-massage-bed",
        name: "비렉스 안마베드",
        category: "안마베드",
        visible: true,
      },
      "prod-hidden": {
        id: "prod-hidden",
        name: "숨김 제품",
        category: "정수기",
        visible: false,
      },
    };
    store.storeReviews = {};
  });

  it("정상 저장 → visible false·moderation pending·authorMasked 가 원문 아님·ipHash 있음", async () => {
    const res = await submitPendingReview(
      {
        productId: "prod-water",
        rating: 5,
        authorName: "홍길동",
        title: "정말 좋아요",
        body: "물 맛이 정말 좋고 디자인도 깔끔해서 만족스럽게 사용하고 있습니다.",
        consent: true,
      },
      { ipHash: "hash-1234" }
    );

    expect(res.success).toBe(true);
    expect(res.id).toBeTruthy();

    const saved = store.storeReviews[res.id];
    expect(saved).toBeDefined();
    expect(saved.visible).toBe(false);
    expect(saved.moderation).toBe("pending");
    expect(saved.authorMasked).toBe("홍**");
    expect(saved.authorName).toBeUndefined();
    expect(saved.ipHash).toBe("hash-1234");
    expect(saved.source).toBe("own");
    expect(saved.isSample).toBe(false);
    expect(saved.productCategory).toBe("정수기");
  });

  it("안마베드 제품 FORBIDDEN·저장 0회", async () => {
    await expect(
      submitPendingReview(
        {
          productId: "prod-massage-bed",
          rating: 5,
          authorName: "홍길동",
          body: "안마베드 사용 후기입니다 아주 편안하고 좋습니다 훌륭해요.",
          consent: true,
        },
        { ipHash: "hash-1234" }
      )
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "이 제품은 후기를 받지 않습니다",
    });

    expect(Object.keys(store.storeReviews).length).toBe(0);
  });

  it("없는 제품 NOT_FOUND·저장 0회", async () => {
    await expect(
      submitPendingReview(
        {
          productId: "non-existent",
          rating: 5,
          authorName: "홍길동",
          body: "없는 제품에 대한 후기 작성 테스트입니다. 글자수를 채웁니다.",
          consent: true,
        },
        { ipHash: "hash-1234" }
      )
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    expect(Object.keys(store.storeReviews).length).toBe(0);
  });

  it("링크 본문 BAD_REQUEST·저장 0회", async () => {
    await expect(
      submitPendingReview(
        {
          productId: "prod-water",
          rating: 5,
          authorName: "홍길동",
          body: "여기를 방문하세요 https://example.com 추천합니다 꼭 가보세요.",
          consent: true,
        },
        { ipHash: "hash-1234" }
      )
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });

    expect(Object.keys(store.storeReviews).length).toBe(0);
  });

  it("태그만 빼면 20자 미만 BAD_REQUEST", async () => {
    await expect(
      submitPendingReview(
        {
          productId: "prod-water",
          rating: 5,
          authorName: "홍길동",
          body: "<div><b>좋아요 최고</b> <span>추천</span></div>",
          consent: true,
        },
        { ipHash: "hash-1234" }
      )
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });

    expect(Object.keys(store.storeReviews).length).toBe(0);
  });

  it("honeypot → success·저장 0회", async () => {
    const caller = storeRouter.createCaller({
      req: { ip: "127.0.0.1" },
    } as any);

    const res = await caller.submitReview({
      productId: "prod-water",
      rating: 5,
      authorName: "스팸봇",
      body: "스팸 후기 내용입니다 20자 이상으로 길게 작성합니다.",
      consent: true,
      website: "http://spam.example.com",
    });

    expect(res).toEqual({ success: true });
    expect(Object.keys(store.storeReviews).length).toBe(0);
  });

  it("moderate approve → visible true / hide → visible false", async () => {
    store.storeReviews["rev-1"] = {
      id: "rev-1",
      source: "own",
      visible: false,
      moderation: "pending",
    };

    const appRes = await moderateReview("rev-1", "approve");
    expect(appRes.success).toBe(true);
    expect(store.storeReviews["rev-1"].visible).toBe(true);
    expect(store.storeReviews["rev-1"].moderation).toBe("approved");

    const hideRes = await moderateReview("rev-1", "hide");
    expect(hideRes.success).toBe(true);
    expect(store.storeReviews["rev-1"].visible).toBe(false);
    expect(store.storeReviews["rev-1"].moderation).toBe("hidden");

    const showRes = await moderateReview("rev-1", "show");
    expect(showRes.success).toBe(true);
    expect(store.storeReviews["rev-1"].visible).toBe(true);
    expect(store.storeReviews["rev-1"].moderation).toBe("approved");
  });

  it("공식몰 approve BAD_REQUEST", async () => {
    store.storeReviews["coway-1"] = {
      id: "coway-1",
      source: "coway.com",
      visible: true,
    };

    await expect(moderateReview("coway-1", "approve")).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("승인된 own 1건 + 공식몰 2건 → listPublicReviews 결과에 공식몰 1건만(기존 대체 규칙 확인)", async () => {
    store.storeReviews = {
      "own-1": {
        id: "own-1",
        source: "own",
        isSample: false,
        visible: true,
        moderation: "approved",
        productCategory: "정수기",
        createdAt: "2026-10-15T00:00:00.000Z",
      },
      "coway-1": {
        id: "coway-1",
        source: "coway.com",
        isSample: false,
        visible: true,
        productCategory: "정수기",
        createdAt: "2026-10-01T00:00:00.000Z", // 오래된 공식몰 후기
      },
      "coway-2": {
        id: "coway-2",
        source: "coway.com",
        isSample: false,
        visible: true,
        productCategory: "정수기",
        createdAt: "2026-10-02T00:00:00.000Z",
      },
    };

    const res = await listPublicReviews();
    expect(res.items).toHaveLength(2);
    const ids = res.items.map((r) => r.id);
    expect(ids).toContain("own-1");
    expect(ids).toContain("coway-2");
    expect(ids).not.toContain("coway-1"); // 오래된 공식몰 후기 1건 제외됨
  });
});
