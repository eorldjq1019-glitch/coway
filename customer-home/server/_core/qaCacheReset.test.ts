import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock firestore to prevent real Firestore network access
vi.mock("./firestore.js", () => ({
  firestore: {
    collection: vi.fn(),
  },
}));

import { clearAllServerCaches } from "./qaCacheReset.js";
import {
  setMemoryCatalogCache,
  getMemoryCatalogCache,
} from "../db/catalogCache.js";
import { memo, getMemoCacheSize } from "../db/readMemo.js";
import { cachedRead } from "../db/readCache.js";
import { clearAnalyticsSummaryCache } from "../routers/analytics.js";

describe("qaCacheReset - clearAllServerCaches", () => {
  beforeEach(() => {
    clearAllServerCaches();
  });

  it("resets catalog memory cache to null", () => {
    setMemoryCatalogCache([
      {
        id: "prod-1",
        name: "Test Product",
        modelName: "CHP-1234",
        category: "water",
        rentalFee: 10000,
        regularPrice: 20000,
        orderSeq: 1,
        featured: false,
        best: false,
        spec: {},
        updatedAt: new Date().toISOString(),
        version: 1,
      } as any,
    ]);
    expect(getMemoryCatalogCache()).not.toBeNull();

    clearAllServerCaches();

    expect(getMemoryCatalogCache()).toBeNull();
  });

  it("resets readMemo in-memory cache size to 0", async () => {
    await memo("qa-memo-key", 60_000, async () => ({ value: 42 }));
    expect(getMemoCacheSize()).toBeGreaterThan(0);

    clearAllServerCaches();

    expect(getMemoCacheSize()).toBe(0);
  });

  it("clears cachedRead so loader is called again", async () => {
    const loader = vi.fn(async () => ({ ok: true }));

    const r1 = await cachedRead("qa-cached-read-key", 60_000, loader);
    expect(r1).toEqual({ ok: true });
    expect(loader).toHaveBeenCalledTimes(1);

    // Second call should hit memoryCache without calling loader
    const r2 = await cachedRead("qa-cached-read-key", 60_000, loader);
    expect(r2).toEqual({ ok: true });
    expect(loader).toHaveBeenCalledTimes(1);

    clearAllServerCaches();

    // After reset, loader must be called again
    const r3 = await cachedRead("qa-cached-read-key", 60_000, loader);
    expect(r3).toEqual({ ok: true });
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("exports clearAnalyticsSummaryCache and runs without error", () => {
    expect(typeof clearAnalyticsSummaryCache).toBe("function");
    expect(() => clearAnalyticsSummaryCache()).not.toThrow();
  });
});
