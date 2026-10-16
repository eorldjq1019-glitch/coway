import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { deleteReview } from "./db/storeReviews.js";
import { hideReviewEverywhere } from "./db/hiddenReviews.js";
import { cachedPublicRead, _resetMemoryPublicReadCache } from "./db/publicReadCache.js";
import * as pubCache from "./db/publicReadCache.js";
import { purgeLeadBackupCopies } from "./db/leadVaultPurge.js";
import { sendPortalMessage } from "./db/portalMessages.js";
import { planOfficialBanners } from "../scripts/seedOfficialBannerPlan.mjs";
import { firestore } from "./_core/firestore.js";
import { ENV } from "./_core/env.js";

const redisSetCalls: Array<{ key: string; val: any; opts?: any }> = [];
let redisThrowSadd = false;

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async sadd() { if (redisThrowSadd) throw new Error("REDIS_SADD_FAIL"); return 1; }
    async smembers() { return []; }
    async srem() { return 1; }
    async get() { return null; }
    async set(key: string, val: any, opts?: any) {
      redisSetCalls.push({ key, val, opts });
      return "OK";
    }
  },
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({ from: () => ({ upsert: vi.fn().mockResolvedValue({ error: null }) }) }),
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(),
  },
}));

describe("FINAL3 P1 6건 검증 시험", () => {
  const origFetch = globalThis.fetch;
  const origVercelEnv = process.env.VERCEL_ENV;

  beforeEach(() => {
    vi.clearAllMocks();
    _resetMemoryPublicReadCache();
    redisSetCalls.length = 0;
    redisThrowSadd = false;
    process.env.VERCEL_ENV = origVercelEnv;
    ENV.upstashRedisRestUrl = "https://mock.upstash.io";
    ENV.upstashRedisRestToken = "mock-token";
    ENV.supabaseUrl = "https://mock.supabase.co";
    ENV.supabaseServiceRoleKey = "mock-key";
  });

  afterEach(() => {
    globalThis.fetch = origFetch;
    process.env.VERCEL_ENV = origVercelEnv;
  });

  it("1. Redis SADD 실패 → invalidatePublicRead('reviews') 1회 후 오류", async () => {
    redisThrowSadd = true;
    const invSpy = vi.spyOn(pubCache, "invalidatePublicRead").mockResolvedValue();
    vi.spyOn(firestore, "collection").mockReturnValue({
      doc: () => ({ delete: vi.fn().mockResolvedValue(undefined) }),
    } as any);

    await expect(deleteReview("rev-fail")).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
    expect(invSpy).toHaveBeenCalledTimes(1);
    expect(invSpy).toHaveBeenCalledWith("reviews");
  });

  it("2. Supabase 조회 실패 → 사본 push 0회·supabase:false", async () => {
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("reviews%3Ahidden")) throw new Error("SUPABASE_PULL_FAIL");
      return { ok: true, json: async () => [] };
    });

    const snapMod = await import("./db/supabaseSnapshots.js");
    const pushSpy = vi.spyOn(snapMod, "pushSnapshot");

    const res = await hideReviewEverywhere("rev-supa-fail");
    expect(res.redis).toBe(true);
    expect(res.supabase).toBe(false);
    expect(pushSpy).not.toHaveBeenCalled();
  });

  it("3. product:x redisSec 300 → Redis set ex 300", async () => {
    await cachedPublicRead("product:test-100", async () => ({ id: "p1", price: 1000 }), {
      redisSec: 300,
    });
    const setCall = redisSetCalls.find((c) => c.key === "pub:v1:product:test-100");
    expect(setCall).toBeDefined();
    expect(setCall?.opts).toEqual({ ex: 300 });
  });

  it("4. VERCEL_ENV production·설정 없음 → failed 에 supabase:not_configured, 개발 환경 → []", async () => {
    ENV.supabaseUrl = "";
    ENV.supabaseServiceRoleKey = "";
    vi.spyOn(firestore, "collection").mockReturnValue({
      doc: () => ({ delete: vi.fn().mockResolvedValue(undefined) }),
      where: () => ({ limit: () => ({ get: vi.fn().mockResolvedValue({ empty: true, docs: [] }) }) }),
    } as any);

    process.env.VERCEL_ENV = "production";
    const failedProd = await purgeLeadBackupCopies("lead-prod-1");
    expect(failedProd).toContain("supabase:not_configured");

    process.env.VERCEL_ENV = "development";
    const failedDev = await purgeLeadBackupCopies("lead-dev-1");
    expect(failedDev).toEqual([]);
  });

  it("5. 알림 create 실패 → notifiedAt 쓰기 0, 재전송 시 알림 1", async () => {
    let notifShouldFail = true;
    let notifCreateCount = 0;
    const msgStore = new Map<string, any>();

    vi.spyOn(firestore, "collection").mockImplementation((col: string) => {
      if (col === "consultationRequests") {
        return {
          doc: () => ({
            get: vi.fn().mockResolvedValue({ exists: true, data: () => ({ customerName: "고객", assigneeId: "agent-1" }) }),
            collection: () => ({
              doc: (id: string) => ({
                create: vi.fn().mockImplementation(async (d: any) => {
                  if (msgStore.has(id)) { const e: any = new Error("ALREADY_EXISTS"); e.code = 6; throw e; }
                  msgStore.set(id, { ...d });
                }),
                get: vi.fn().mockImplementation(async () => ({ exists: msgStore.has(id), data: () => msgStore.get(id) })),
                update: vi.fn().mockImplementation(async (p: any) => Object.assign(msgStore.get(id), p)),
              }),
            }),
          }),
        } as any;
      }
      if (col === "operatorNotifications") {
        return {
          doc: () => ({
            create: vi.fn().mockImplementation(async () => {
              if (notifShouldFail) throw new Error("NOTIFICATION_CREATE_FAIL");
              notifCreateCount++;
            }),
          }),
        } as any;
      }
      return {} as any;
    });

    const cId = "msg-client-fail-recover";
    const payload = { sender: "customer" as const, senderName: "고객", text: "문의 내용입니다." };

    await sendPortalMessage("lead-999", payload, cId);
    expect(msgStore.get(cId)?.notifiedAt).toBeNull();

    notifShouldFail = false;
    await sendPortalMessage("lead-999", payload, cId);
    expect(notifCreateCount).toBe(1);
    expect(msgStore.get(cId)?.notifiedAt).toBeDefined();
  });

  it("6. planOfficialBanners([]) throw, 기존 4개 중 3개 삭제 계획 → allowMassDelete 없으면 거부", () => {
    expect(() => planOfficialBanners([], new Map())).toThrow("입력이 비어 있습니다.");
    expect(() => planOfficialBanners({ banners: [] }, new Map())).toThrow("입력이 비어 있습니다.");

    const existingDocs = new Map([
      ["official-hero-1", { source: "official-coway" }],
      ["official-hero-2", { source: "official-coway" }],
      ["official-hero-3", { source: "official-coway" }],
      ["official-hero-4", { source: "official-coway" }],
    ]);
    const input = [{ order: 1, kind: "hero" }];

    expect(() => planOfficialBanners(input, existingDocs)).toThrow(/50%를 초과/);
    expect(() => planOfficialBanners(input, existingDocs, { allowMassDelete: true })).not.toThrow();
  });
});
