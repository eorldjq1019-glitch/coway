import { describe, it, expect, beforeEach, vi } from "vitest";
import { bannerUpsertSchema } from "../shared/storeTypes.js";

const store: Record<string, Record<string, any>> = {};
let writeCount = 0;

class StrictMockTx {
  private written = false;

  async get(refOrQuery: any) {
    if (this.written) throw new Error("StrictTxViolation");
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
    writeCount++;
    const [col, id] = ref._path.split("/");
    store[col] = store[col] || {};
    const existing = opts?.merge ? store[col][id] || {} : {};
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
    runTransaction: async (cb: any) => cb(new StrictMockTx()),
  },
}));

import { listBanners, upsertBanner, reorderBanners } from "./db/storeBanners.js";

describe("storeBanners", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    writeCount = 0;
  });

  it("기간 밖 및 숨김 배너 제외 확인", async () => {
    const now = new Date("2026-10-15T12:00:00Z");
    store.storeBanners = {
      b1: { id: "b1", kind: "hero", title: "보이는 배너", visible: true, order: 0 },
      b2: { id: "b2", kind: "hero", title: "숨김 배너", visible: false, order: 1 },
      b3: {
        id: "b3",
        kind: "hero",
        title: "미래 배너",
        visible: true,
        startAt: "2026-10-16T00:00:00Z",
        order: 2,
      },
      b4: {
        id: "b4",
        kind: "hero",
        title: "만료 배너",
        visible: true,
        endAt: "2026-10-14T00:00:00Z",
        order: 3,
      },
      b5: {
        id: "b5",
        kind: "hero",
        title: "기간 내 배너",
        visible: true,
        startAt: "2026-10-10T00:00:00Z",
        endAt: "2026-10-20T00:00:00Z",
        order: 4,
      },
    };

    const banners = await listBanners({ includeHidden: false, now });
    expect(banners.map((b) => b.id)).toEqual(["b1", "b5"]);

    const allBanners = await listBanners({ includeHidden: true });
    expect(allBanners).toHaveLength(5);
  });

  it("videoUrl이 video 아닌 kind일 때 zod 스키마 및 upsertBanner 거부", async () => {
    const invalidInput: any = {
      kind: "hero",
      title: "히어로",
      imageUrl: "https://example.com/hero.png",
      linkUrl: "/products",
      videoUrl: "https://www.youtube.com/watch?v=123",
    };

    const parsed = bannerUpsertSchema.safeParse(invalidInput);
    expect(parsed.success).toBe(false);

    await expect(upsertBanner(invalidInput)).rejects.toThrow(
      "videoUrl은 video 배너에만 입력할 수 있습니다."
    );
  });

  it("유튜브 외의 주소는 videoUrl로 거부", () => {
    const invalidVideoInput: any = {
      kind: "video",
      title: "비디오",
      imageUrl: "https://example.com/thumb.png",
      linkUrl: "/",
      videoUrl: "https://vimeo.com/12345",
    };

    const parsed = bannerUpsertSchema.safeParse(invalidVideoInput);
    expect(parsed.success).toBe(false);

    const validVideoInput: any = {
      kind: "video",
      title: "비디오",
      imageUrl: "https://example.com/thumb.png",
      linkUrl: "/",
      videoUrl: "https://www.youtube.com/watch?v=123",
    };
    expect(bannerUpsertSchema.safeParse(validVideoInput).success).toBe(true);

    const validShortVideo: any = {
      kind: "video",
      title: "비디오",
      imageUrl: "https://example.com/thumb.png",
      linkUrl: "/",
      videoUrl: "https://youtu.be/12345",
    };
    expect(bannerUpsertSchema.safeParse(validShortVideo).success).toBe(true);
  });

  it("reorderBanners: 같은 kind 내 원자적 순서 갱신 및 불일치 시 CONFLICT", async () => {
    store.storeBanners = {
      b1: { id: "b1", kind: "benefit", order: 0 },
      b2: { id: "b2", kind: "benefit", order: 1 },
    };

    const res = await reorderBanners("benefit", ["b2", "b1"]);
    expect(res.success).toBe(true);
    expect(store.storeBanners.b2.order).toBe(0);
    expect(store.storeBanners.b1.order).toBe(1);

    await expect(reorderBanners("benefit", ["b2"])).rejects.toThrow(
      "목록이 바뀌었습니다. 새로고침 후 다시 시도하세요"
    );
  });
});
