import { describe, expect, it, vi, beforeEach } from "vitest";

const mockBatchSet = vi.fn();
const mockBatchCommit = vi.fn().mockResolvedValue(undefined);
const mockCollection = vi.fn().mockReturnValue({
  doc: () => ({}),
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    batch: () => ({
      set: mockBatchSet,
      commit: mockBatchCommit,
    }),
    collection: (name: string) => mockCollection(name),
  },
}));

vi.mock("./_core/env.js", () => ({
  ENV: {
    supabaseUrl: "",
    supabaseServiceRoleKey: "",
  },
  getProcessEnv: () => ({ NODE_ENV: "test" } as NodeJS.ProcessEnv),
  isTest: () => true,
}));

import { analyticsExpireAt, saveAnalyticsBatch } from "./db/analyticsEvents.js";

describe("Analytics TTL expireAt tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("analyticsExpireAt calculates exact date (+13 months)", () => {
    const base = new Date("2026-10-06T00:00:00Z");
    const expireAt = analyticsExpireAt(base);
    expect(expireAt.getUTCFullYear()).toBe(2027);
    expect(expireAt.getUTCMonth()).toBe(10); // 10 is November in 0-indexed month
    expect(expireAt.getUTCDate()).toBe(6);
  });

  it("saveAnalyticsBatch sets expireAt field on firestore document approx 13 months after createdAt", async () => {
    const ts = new Date("2026-10-06T12:34:56Z").getTime();
    const batch = {
      app: "customer" as const,
      sid: "sid_ttl_test_123",
      events: [
        { type: "page_view" as const, name: "home", ts, props: {} },
      ],
    };

    const res = await saveAnalyticsBatch(batch, {
      ipHash: "testhash",
      uaClass: "mobile",
    });

    expect(res.storage).toBe("firestore");
    expect(mockBatchSet).toHaveBeenCalledTimes(1);

    const savedDoc = mockBatchSet.mock.calls[0][1];
    expect(savedDoc.createdAt).toEqual(new Date(ts));
    expect(savedDoc.expireAt).toBeInstanceOf(Date);
    expect(savedDoc.expireAt.getUTCFullYear()).toBe(2027);
    expect(savedDoc.expireAt.getUTCMonth()).toBe(10);
    expect(savedDoc.expireAt.getUTCDate()).toBe(6);
    expect(savedDoc.expireAt.getTime() - savedDoc.createdAt.getTime()).toBeGreaterThan(390 * 24 * 3600 * 1000);
  });
});
