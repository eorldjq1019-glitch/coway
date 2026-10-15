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
            data: () => ({ ...d }),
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

import { listPublicReviews, listAdminReviews } from "./db/storeReviews.js";
import { listBanners } from "./db/storeBanners.js";

describe("store.timestamps serialization", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
  });

  it("converts Timestamp object ({ toDate: () => Date }) createdAt to ISO string", async () => {
    const ts = { toDate: () => new Date("2026-10-15T10:00:00.000Z") };
    store.storeReviews = {
      r1: { id: "r1", isSample: false, visible: true, createdAt: ts },
    };

    const pubRes = await listPublicReviews();
    expect(pubRes.items).toHaveLength(1);
    expect(pubRes.items[0].createdAt).toBe("2026-10-15T10:00:00.000Z");

    const adminRes = await listAdminReviews();
    expect(adminRes).toHaveLength(1);
    expect(adminRes[0].createdAt).toBe("2026-10-15T10:00:00.000Z");
  });

  it("converts Date instance createdAt to ISO string", async () => {
    store.storeReviews = {
      r2: {
        id: "r2",
        isSample: false,
        visible: true,
        createdAt: new Date("2026-10-15T11:00:00.000Z"),
      },
    };

    const pubRes = await listPublicReviews();
    expect(pubRes.items[0].createdAt).toBe("2026-10-15T11:00:00.000Z");
  });

  it("leaves string createdAt as ISO string", async () => {
    store.storeReviews = {
      r3: {
        id: "r3",
        isSample: false,
        visible: true,
        createdAt: "2026-10-15T12:00:00.000Z",
      },
    };

    const pubRes = await listPublicReviews();
    expect(pubRes.items[0].createdAt).toBe("2026-10-15T12:00:00.000Z");
  });

  it("handles banner timestamps: null startAt/endAt stays null, Timestamp/Date/string to ISO", async () => {
    const ts = { toDate: () => new Date("2026-10-15T09:00:00.000Z") };
    store.storeBanners = {
      b1: {
        id: "b1",
        kind: "hero",
        title: "배너1",
        visible: true,
        order: 0,
        startAt: null,
        endAt: null,
        createdAt: ts,
        updatedAt: new Date("2026-10-15T09:30:00.000Z"),
      },
      b2: {
        id: "b2",
        kind: "hero",
        title: "배너2",
        visible: true,
        order: 1,
        startAt: { toDate: () => new Date("2026-10-01T00:00:00.000Z") },
        endAt: "2026-10-31T23:59:59.000Z",
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-10-01T00:00:00.000Z",
      },
    };

    const banners = await listBanners({ includeHidden: true });
    expect(banners).toHaveLength(2);

    expect(banners[0].id).toBe("b1");
    expect(banners[0].startAt).toBeNull();
    expect(banners[0].endAt).toBeNull();
    expect(banners[0].createdAt).toBe("2026-10-15T09:00:00.000Z");
    expect(banners[0].updatedAt).toBe("2026-10-15T09:30:00.000Z");

    expect(banners[1].id).toBe("b2");
    expect(banners[1].startAt).toBe("2026-10-01T00:00:00.000Z");
    expect(banners[1].endAt).toBe("2026-10-31T23:59:59.000Z");
  });
});
