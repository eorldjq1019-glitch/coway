import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  pushSnapshot,
  pullSnapshot,
  _resetSnapshotPushMemoForTests,
} from "./db/supabaseSnapshots.js";
import {
  cachedPublicRead,
  _resetMemoryPublicReadCache,
} from "./db/publicReadCache.js";
import {
  getStaleCatalogProducts,
  _resetMemoryCatalogCache,
} from "./db/catalogCache.js";
import { ENV } from "./_core/env.js";

// Mock Supabase & Monitoring
let mockConfigured = true;
const mockUpsert = vi.fn();
const mockCaptureServerError = vi.fn();

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => mockConfigured,
  getSupabaseClient: () => ({
    from: (_table: string) => ({
      upsert: (...args: any[]) => mockUpsert(...args),
    }),
  }),
}));

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: (...args: any[]) => mockCaptureServerError(...args),
}));

// Mock Redis for cache tests
const mockRedisStore = new Map<string, string>();
vi.mock("@upstash/redis", () => {
  return {
    Redis: class {
      constructor() {}
      async get(key: string) {
        const val = mockRedisStore.get(key);
        return val ? JSON.parse(val) : null;
      }
      async set(key: string, val: string, _opts?: any) {
        mockRedisStore.set(key, typeof val === "string" ? val : JSON.stringify(val));
      }
      async del(key: string) {
        mockRedisStore.delete(key);
      }
      async sadd() {}
      async smembers() {
        return [];
      }
    },
  };
});

describe("supabaseSnapshots", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    mockConfigured = true;
    _resetSnapshotPushMemoForTests();
    _resetMemoryPublicReadCache();
    _resetMemoryCatalogCache();
    mockRedisStore.clear();

    ENV.supabaseUrl = "https://mock.supabase.co";
    ENV.supabaseServiceRoleKey = "mock-service-role-key";
    ENV.upstashRedisRestUrl = "https://mock.upstash.io";
    ENV.upstashRedisRestToken = "mock-token";

    mockUpsert.mockResolvedValue({ data: [{}], error: null });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  it("1. 미설정 → upsert 0회, pull null, fetch 0회", async () => {
    mockConfigured = false;
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as any;

    await pushSnapshot("test:1", { a: 1 });
    expect(mockUpsert).not.toHaveBeenCalled();

    const pulled = await pullSnapshot("test:1");
    expect(pulled).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("2. 같은 내용 두 번 push → upsert 1회 (메모이제이션)", async () => {
    await pushSnapshot("test:memo", { foo: "bar" });
    await pushSnapshot("test:memo", { foo: "bar" });

    expect(mockUpsert).toHaveBeenCalledTimes(1);
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        key: "test:memo",
        payload: { foo: "bar" },
      })
    );
  });

  it("3. 내용 바뀌면 upsert 2회", async () => {
    await pushSnapshot("test:change", { count: 1 });
    await pushSnapshot("test:change", { count: 2 });

    expect(mockUpsert).toHaveBeenCalledTimes(2);
  });

  it("4. 11분 뒤 같은 내용 → 다시 1회 (TTL 만료)", async () => {
    vi.useFakeTimers();
    await pushSnapshot("test:ttl", { msg: "hello" });
    expect(mockUpsert).toHaveBeenCalledTimes(1);

    // Advance 11 minutes
    vi.advanceTimersByTime(11 * 60 * 1000);

    await pushSnapshot("test:ttl", { msg: "hello" });
    expect(mockUpsert).toHaveBeenCalledTimes(2);
  });

  it("5. upsert error → throw 없음 & captureServerError 호출", async () => {
    const errorObj = new Error("Supabase upsert DB crash");
    mockUpsert.mockResolvedValue({ data: null, error: errorObj });

    await expect(pushSnapshot("test:err", { safe: true })).resolves.toBeUndefined();
    expect(mockCaptureServerError).toHaveBeenCalledWith(
      errorObj,
      expect.objectContaining({ stage: "supabaseSnapshots.push", key: "test:err" })
    );
  });

  it("6. pull 성공 → payload 반환", async () => {
    const mockPayload = { id: "p1", name: "Coway Water Purifier" };
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ payload: mockPayload }],
    } as any);

    const result = await pullSnapshot("product:p1");
    expect(result).toEqual(mockPayload);
  });

  it("7. pull 4초 지연 → 3초 timeout 상한으로 null 반환", async () => {
    globalThis.fetch = vi.fn().mockImplementation((_url, opts) => {
      return new Promise((resolve, reject) => {
        const signal = opts?.signal as AbortSignal | undefined;
        const timer = setTimeout(() => {
          resolve({
            ok: true,
            json: async () => [{ payload: "delayed" }],
          });
        }, 4000);

        if (signal) {
          signal.addEventListener("abort", () => {
            clearTimeout(timer);
            const err = new Error("This operation was aborted");
            err.name = "AbortError";
            reject(err);
          });
        }
      });
    }) as any;

    const res = await pullSnapshot("delayed:key");
    expect(res).toBeNull();
  }, 10000);

  it("8. cachedPublicRead: loader 성공 → pushSnapshot 비동기 호출 (await 안 함)", async () => {
    let upsertResolve: (() => void) | null = null;
    mockUpsert.mockImplementation(() => {
      return new Promise((resolve) => {
        upsertResolve = () => resolve({ data: [{}], error: null });
      });
    });

    const loader = vi.fn().mockResolvedValue({ status: "ok" });
    const result = await cachedPublicRead("pub:async:test", loader);

    // loader 결과가 push 완료 전에 이미 반환됨을 확인
    expect(result).toEqual({ status: "ok" });
    // dynamic import microtask 실행 허용
    await new Promise((r) => setTimeout(r, 10));
    expect(upsertResolve).not.toBeNull();
    if (upsertResolve) (upsertResolve as any)();
  });

  it("9. loader 실패 & 메모리/Redis 보관본 없음 & Supabase 사본 있음 → 사본 반환", async () => {
    const snapshotData = { fallback: "from_supabase" };
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ payload: snapshotData }],
    } as any);

    const loader = vi.fn().mockRejectedValue(new Error("Firestore Down"));
    const result = await cachedPublicRead("pub:fallback", loader);

    expect(result).toEqual(snapshotData);
  });

  it("10. loader 실패 & 보관본 없고 Supabase 사본도 없으면 원래 오류 throw", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      text: async () => "Not Found",
    } as any);

    const loader = vi.fn().mockRejectedValue(new Error("Firestore Down Forever"));
    await expect(cachedPublicRead("pub:fail:all", loader)).rejects.toThrow("Firestore Down Forever");
  });

  it("11. getStaleCatalogProducts: 보관본 없고 Supabase 사본 있으면 그 목록 반환", async () => {
    const catalogData = [{ id: "cat1", name: "Icon Ice", categoryId: "water" }];
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ payload: catalogData }],
    } as any);

    const stale = await getStaleCatalogProducts();
    expect(stale).toEqual(catalogData);
  });
});
