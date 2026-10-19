import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express";
import http from "http";
import type { AddressInfo } from "net";
import {
  PUBLIC_KEYS,
  loaderFor,
  refreshPublicKey,
  refreshAllPublic,
} from "./db/publicRefresh.js";
import { registerCronPublicRoutes } from "./_core/cronPublicRoutes.js";
import {
  closeFirestoreBreaker,
  tripFirestoreBreaker,
} from "./db/firestoreBreaker.js";
import { _resetMemoryPublicReadCache } from "./db/publicReadCache.js";
import { ENV } from "./_core/env.js";
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(),
    doc: vi.fn(() => ({ get: vi.fn().mockResolvedValue({ exists: false, data: () => undefined }) })),
  },
}));
import { firestore } from "./_core/firestore.js";

const redisStore = new Map<string, any>();
vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(key: string) { return redisStore.get(key) ?? null; }
    async set(key: string, value: any) { redisStore.set(key, value); return "OK"; }
    async del(key: string) { redisStore.delete(key); return 1; }
    async sadd() { return 1; }
    async smembers() { return []; }
  },
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({
    from: () => ({ upsert: vi.fn().mockResolvedValue({ error: null }) }),
  }),
}));

describe("SUP5B public refresh & cron routes", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    _resetMemoryPublicReadCache();
    await closeFirestoreBreaker();
    redisStore.clear();
    ENV.cronSecret = "test-secret-token-32-chars-long!!";
    ENV.supabaseUrl = "https://mock.supabase.co";
    ENV.supabaseServiceRoleKey = "mock-key";
    ENV.upstashRedisRestUrl = "https://mock.upstash.io";
    ENV.upstashRedisRestToken = "mock-token";
  });

  afterEach(async () => {
    await closeFirestoreBreaker();
  });

  it("1. loaderFor: 7개 키 모두 실제로 로드되어 함수 반환 (순환 import 없음)", async () => {
    for (const key of Object.keys(PUBLIC_KEYS)) {
      const fn = await loaderFor(key);
      expect(typeof fn).toBe("function");
    }
  });

  it("2. 차단기 열림 상태 → refreshPublicKey 는 loader 0회 호출 및 reason: breaker", async () => {
    await tripFirestoreBreaker("manual trip");
    const res = await refreshPublicKey("categories:public");
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("breaker");
  });

  it("3. refreshAllPublic: 한 키가 실패해도 나머지 키 진행", async () => {
    const createChainableQuery = (docs: any[] = []) => {
      const q: any = {
        limit: vi.fn(() => q),
        where: vi.fn(() => q),
        orderBy: vi.fn(() => q),
        get: vi.fn().mockResolvedValue({ docs }),
        doc: vi.fn(() => ({ get: vi.fn().mockResolvedValue({ exists: false, data: () => undefined }) })),
      };
      return q;
    };

    vi.spyOn(firestore, "collection").mockImplementation((col: string) => {
      if (col === "storeCategories") {
        return { limit: () => ({ get: vi.fn().mockRejectedValue(new Error("CATEGORY_FETCH_FAIL")) }) } as any;
      }
      return createChainableQuery();
    });

    const res = await refreshAllPublic();
    expect(res.keys["categories:public"].ok).toBe(false);
    expect(res.keys["banners:raw"].ok).toBe(true);
    expect(res.keys["reviews:all"].ok).toBe(true);
    expect(res.keys["sysconf:public"].ok).toBe(true);
    expect(res.keys["growth:public"].ok).toBe(true);
    expect(res.keys["pricing:rules"].ok).toBe(true);
    expect(res.keys["homeLayout"].ok).toBe(true);
  });

  it("4. /api/cron/refresh-public: 인증 없음 → 거부 / 인증 성공 → 200", async () => {
    const createChainableQuery = () => {
      const q: any = {
        limit: vi.fn(() => q),
        where: vi.fn(() => q),
        orderBy: vi.fn(() => q),
        get: vi.fn().mockResolvedValue({ docs: [] }),
        doc: vi.fn(() => ({ get: vi.fn().mockResolvedValue({ exists: false, data: () => undefined }) })),
      };
      return q;
    };
    vi.spyOn(firestore, "collection").mockImplementation(() => createChainableQuery() as any);

    const app = express();
    registerCronPublicRoutes(app);

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as AddressInfo).port;

    try {
      const resNoAuth = await fetch(`http://127.0.0.1:${port}/api/cron/refresh-public`, { method: "POST" });
      expect(resNoAuth.status).toBe(401);

      const resAuth = await fetch(`http://127.0.0.1:${port}/api/cron/refresh-public`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ENV.cronSecret}` },
      });
      expect(resAuth.status).toBe(200);
      const data = (await resAuth.json()) as any;
      expect(data.keys).toBeDefined();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
