import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { submitPendingReview, moderateReview } from "./db/storeReviewSubmit.js";
import { getHiddenReviewIds, unhideReview, _resetHiddenReviewsForTests } from "./db/hiddenReviews.js";
import { pushSnapshot, _resetSnapshotPushMemoForTests } from "./db/supabaseSnapshots.js";
import { refreshPublicKey } from "./db/publicRefresh.js";
import { registerActiveLoader } from "./db/publicReadPrime.js";
import { _resetMemoryPublicReadCache } from "./db/publicReadCache.js";
import { ENV } from "./_core/env.js";

const mockDocs = new Map<string, any>();
let redisThrowSadd = false;
let redisThrowSrem = false;
let redisMembers: string[] = [];

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async sadd() { if (redisThrowSadd) throw new Error("REDIS_SADD_FAIL"); return 1; }
    async srem() { if (redisThrowSrem) throw new Error("REDIS_SREM_FAIL"); return 1; }
    async smembers() { return [...redisMembers]; }
  },
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => ({
      doc: (id: string) => ({
        get: async () => ({ exists: mockDocs.has(id), id, data: () => mockDocs.get(id) }),
        create: async (data: any) => {
          if (mockDocs.has(id)) {
            const err: any = new Error("ALREADY_EXISTS");
            err.code = 6;
            throw err;
          }
          mockDocs.set(id, data);
        },
        update: async (patch: any) => {
          const cur = mockDocs.get(id) || {};
          mockDocs.set(id, { ...cur, ...patch });
        },
        delete: async () => mockDocs.delete(id),
      }),
      add: async (data: any) => {
        const id = "auto-" + Math.random().toString(36).slice(2, 8);
        mockDocs.set(id, data);
        return { id };
      },
    }),
  },
}));

describe("SUP5B2: review submit idempotency, hidden reviews union, snapshot retry, and timeout", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    mockDocs.clear();
    redisMembers = [];
    redisThrowSadd = false;
    redisThrowSrem = false;
    _resetMemoryPublicReadCache();
    _resetHiddenReviewsForTests();
    _resetSnapshotPushMemoForTests();
    ENV.supabaseUrl = "https://mock.supabase.co";
    ENV.supabaseServiceRoleKey = "mock-service-key";
    ENV.upstashRedisRestUrl = "https://mock.upstash.io";
    ENV.upstashRedisRestToken = "mock-token";
    mockDocs.set("prod-1", { visible: true, name: "아이콘 정수기", category: "정수기" });
    mockDocs.set("rev-1", { source: "own", visible: true, moderation: "pending" });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  it("1. 후기 같은 requestId·같은 내용 두 번 → create 1회 성공·두 번째 기존 id 반환 / 다른 본문 → CONFLICT / requestId 없음 → add", async () => {
    const input = {
      requestId: "req-1111",
      productId: "prod-1",
      rating: 5,
      authorName: "홍길동",
      body: "정말 깨끗하고 맛있는 물이 나오는 정수기입니다 20자 이상 필수",
      consent: true as const,
    };
    const r1 = await submitPendingReview(input, { ipHash: "ip-1" });
    expect(r1).toEqual({ success: true, id: "req-1111" });

    const r2 = await submitPendingReview(input, { ipHash: "ip-1" });
    expect(r2).toEqual({ success: true, id: "req-1111" });

    await expect(
      submitPendingReview({ ...input, body: "다른 내용의 후기 본문입니다 공백 제외 20자 이상 입력해야 통과" }, { ipHash: "ip-1" })
    ).rejects.toMatchObject({ code: "CONFLICT" });

    const { requestId: _omit, ...noReq } = input;
    const r4 = await submitPendingReview(noReq, { ipHash: "ip-1" });
    expect(r4.success).toBe(true);
    expect(r4.id).toMatch(/^auto-/);
  });

  it("2. Redis smembers [] + Supabase 사본 ['r2'] → r2 숨김 / Supabase 조회는 10분 안 두 번 읽어도 1회", async () => {
    let pullCount = 0;
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("reviews%3Ahidden")) {
        pullCount++;
        return {
          ok: true,
          json: async () => [{ payload: ["r2"], updated_at: new Date().toISOString() }],
        };
      }
      return { ok: false };
    });

    const hidden1 = await getHiddenReviewIds();
    expect(hidden1.has("r2")).toBe(true);
    expect(pullCount).toBe(1);

    const hidden2 = await getHiddenReviewIds();
    expect(hidden2.has("r2")).toBe(true);
    expect(pullCount).toBe(1);
  });

  it("3. Redis sadd 실패 → moderateReview(hide) 가 INTERNAL_SERVER_ERROR", async () => {
    redisThrowSadd = true;
    await expect(moderateReview("rev-1", "hide")).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
      message: "숨김 목록 저장에 실패했습니다. 다시 시도해 주세요.",
    });
  });

  it("4. unhide → Supabase 사본에서 r2 빠진 배열 push, 실패면 throw", async () => {
    let pushedPayload: any = null;
    let pushShouldFail = false;
    globalThis.fetch = vi.fn().mockImplementation(async (url: string, opts?: any) => {
      const u = String(url);
      if (u.includes("reviews%3Ahidden") && (!opts || opts.method === "GET")) {
        return {
          ok: true,
          json: async () => [{ payload: ["r1", "r2"], updated_at: new Date().toISOString() }],
        };
      }
      if (opts?.method === "POST") {
        if (pushShouldFail) return { ok: false, status: 500, text: async () => "push fail" };
        const body = JSON.parse(opts.body || "{}");
        pushedPayload = Array.isArray(body) ? body[0]?.payload : body?.payload;
        return { ok: true, json: async () => (Array.isArray(body) ? body : [body]) };
      }
      return { ok: true, json: async () => [] };
    });

    await unhideReview("r2");
    expect(pushedPayload).toEqual(["r1"]);

    pushShouldFail = true;
    await expect(unhideReview("r1")).rejects.toThrow();
  });

  it("5. pushSnapshot 첫 호출 500 → 같은 데이터 두 번째 호출이 fetch 1회 더 / pushSnapshot 성공 → 두 번째는 생략", async () => {
    let postCount = 0;
    let failPost = true;
    globalThis.fetch = vi.fn().mockImplementation(async (_url: string, opts?: any) => {
      if (opts?.method === "POST") {
        postCount++;
        if (failPost) return { ok: false, status: 500, text: async () => "err" };
        return { ok: true, json: async () => [{ payload: opts.body }] };
      }
      return { ok: true, json: async () => [] };
    });

    await pushSnapshot("test:snap", { num: 42 });
    expect(postCount).toBe(1);

    failPost = false;
    await pushSnapshot("test:snap", { num: 42 });
    expect(postCount).toBe(2);

    await pushSnapshot("test:snap", { num: 42 });
    expect(postCount).toBe(2);
  });

  it("6. loader 25초 → 20초에 timeout(가짜 타이머)", async () => {
    vi.useFakeTimers();
    registerActiveLoader("categories:public", () => new Promise((resolve) => setTimeout(() => resolve(["cat-ok"]), 25_000)));

    const promise = refreshPublicKey("categories:public");
    await vi.advanceTimersByTimeAsync(20_000);
    const res = await promise;
    expect(res).toEqual({ ok: false, reason: "timeout" });
  });
});
