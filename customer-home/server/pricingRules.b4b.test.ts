import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express"; import http from "http"; import type { AddressInfo } from "net";
import { TRPCError } from "@trpc/server"; import { FieldValue } from "firebase-admin/firestore";
import { DEFAULT_PRICING_RULES } from "../shared/pricing.js";

const { store, captureState, mockCheckOutdated, mockInvalidate } = vi.hoisted(() => ({
  store: { docs: new Map<string, any>(), auditLogs: [] as any[], failAudit: false },
  captureState: { calls: 0, finished: false },
  mockCheckOutdated: vi.fn().mockResolvedValue(undefined),
  mockInvalidate: vi.fn().mockResolvedValue(undefined),
}));

const applyMerge = (p: string, d: any, merge?: boolean) => {
  const m = merge && store.docs.has(p) ? { ...store.docs.get(p) } : {};
  for (const [k, v] of Object.entries(d)) {
    if (v?._delete || v === FieldValue.delete() || (v && (v as any)._methodName === "FieldValue.delete")) delete m[k];
    else m[k] = v;
  }
  store.docs.set(p, merge ? m : d);
};

vi.mock("./_core/firestore.js", () => {
  const colMock = {
    doc: (id?: string) => {
      const docId = id || `auto-${Math.random().toString(36).slice(2, 8)}`, p = `${colMock._col}/${docId}`;
      return {
        id: docId, path: p,
        get: async () => ({ exists: store.docs.has(p), id: docId, data: () => store.docs.get(p) }),
        set: async (d: any, opts?: any) => applyMerge(p, d, opts?.merge),
        delete: async () => { store.docs.delete(p); },
      };
    },
    where: () => colMock, limit: () => colMock, get: async () => ({ empty: true, docs: [] }),
    add: async (d: any) => {
      const docId = `audit-${Math.random().toString(36).slice(2, 8)}`;
      store.auditLogs.push({ id: docId, ...d });
      return { id: docId };
    },
    _col: "",
  };
  return {
    firestore: {
      collection: (col: string) => { colMock._col = col; return colMock; },
      runTransaction: async (cb: any) => {
        const writes: Array<() => void> = [];
        const tx = {
          get: async (ref: any) => ref.get(),
          set: (ref: any, d: any, opts?: any) => writes.push(() => applyMerge(ref.path, d, opts?.merge)),
          create: (ref: any, d: any) => {
            if (store.failAudit && ref.path.startsWith("auditLogs/")) throw new Error("AUDIT_FAIL");
            if (store.docs.has(ref.path)) throw new Error(`ALREADY_EXISTS: ${ref.path}`);
            writes.push(() => {
              store.docs.set(ref.path, d);
              if (ref.path.startsWith("auditLogs/")) store.auditLogs.push({ id: ref.id, ...d });
            });
          },
          delete: (ref: any) => writes.push(() => { store.docs.delete(ref.path); }),
        };
        const res = await cb(tx);
        for (const w of writes) w();
        return res;
      },
    },
  };
});

vi.mock("./_core/supabase.js", () => ({ isSupabaseConfigured: () => false, getSupabaseClient: () => ({}) }));
vi.mock("./_core/scheduledTick.js", () => ({ runDuePublications: vi.fn(async () => ({ processed: ["p1"], failed: [] })) }));
vi.mock("./db/quoteOutdated.js", () => ({ checkOutdatedLeads: () => mockCheckOutdated() }));
vi.mock("./db/publicReadCache.js", () => ({ invalidatePublicRead: (k: string) => mockInvalidate(k), cachedPublicRead: (_k: string, fn: any) => fn(), _resetMemoryPublicReadCache: () => {} }));
vi.mock("./_core/monitoring.js", () => ({
  captureServerError: vi.fn(async () => { captureState.calls++; await new Promise((r) => setTimeout(r, 20)); captureState.finished = true; }),
}));
vi.mock("./_core/env.js", () => ({ ENV: { cronSecret: "test-cron-sec" }, isTest: () => true, getProcessEnv: () => process.env }));

import { firestore } from "./_core/firestore.js";
import { savePricingRulesHistory } from "./db/pricingHistory.js";
import { normalizePricingVersion, loadPublicPricingRules } from "./db/pricingRulesRead.js";
import { pricingRulesRouter } from "./routers/pricingRules.js";
import { registerCronRoutes } from "./_core/cronRoutes.js";
import * as schedMod from "./db/pricingSchedule.js";
import * as offHoursMod from "./db/offHoursAssign.js";
import * as partnerAutoMod from "./db/partnerAutoIssue.js";

describe("PL-B4b: 전역 가격 규칙 원자화 및 cron 오류 전파", () => {
  beforeEach(() => {
    store.docs.clear(); store.auditLogs.length = 0; store.failAudit = false;
    captureState.calls = 0; captureState.finished = false; vi.clearAllMocks();
  });
  it("동시 저장 2건", async () => {
    store.docs.set("systemConfigs/pricing_rules", { version: 3 });
    expect(await savePricingRulesHistory(DEFAULT_PRICING_RULES, "u1", "s1", { expectedVersion: 3 })).toBe(4);
    await expect(savePricingRulesHistory(DEFAULT_PRICING_RULES, "u2", "s2", { expectedVersion: 3 })).rejects.toThrow(TRPCError);
    expect(store.docs.has("pricing_rules_history/4") && !store.docs.has("pricing_rules_history/5")).toBe(true);
  });
  it("expectedVersion 불일치 -> CONFLICT·쓰기 0", async () => {
    store.docs.set("systemConfigs/pricing_rules", { version: 3 });
    await expect(savePricingRulesHistory(DEFAULT_PRICING_RULES, "admin", undefined, { expectedVersion: 2 })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(store.docs.get("systemConfigs/pricing_rules").version).toBe(3);
  });
  it("클라이언트 rules.version=99 무시 -> 새 버전은 현재+1", async () => {
    store.docs.set("systemConfigs/pricing_rules", { version: 3 });
    expect(await savePricingRulesHistory({ ...DEFAULT_PRICING_RULES, version: 99 }, "admin", undefined, { expectedVersion: 3 })).toBe(4);
    expect(store.docs.get("systemConfigs/pricing_rules").version).toBe(4);
  });
  it("문서 없음 + expectedVersion 1 -> v2", async () => {
    expect(await savePricingRulesHistory(DEFAULT_PRICING_RULES, "admin", undefined, { expectedVersion: 1 })).toBe(2);
    expect(store.docs.get("systemConfigs/pricing_rules").version).toBe(2);
  });
  it("비정상 버전 저장 시 읽기 1 반환 및 expectedVersion 1로 저장 -> v2", async () => {
    [0, -3, 2.5, "7", NaN].forEach((v) => expect(normalizePricingVersion(v)).toBe(1));
    store.docs.set("systemConfigs/pricing_rules", { version: "7" });
    const loaded = await loadPublicPricingRules();
    expect(loaded.version).toBe(1);
    expect(await savePricingRulesHistory(loaded, "admin", undefined, { expectedVersion: 1 })).toBe(2);
  });
  it("undefined 필드: 본문 삭제 및 이력 strip", async () => {
    store.docs.set("systemConfigs/pricing_rules", { version: 1, manualDiscountMax: 50000 });
    expect(await savePricingRulesHistory({ ...DEFAULT_PRICING_RULES, manualDiscountMax: undefined }, "admin", undefined, { expectedVersion: 1 })).toBe(2);
    expect("manualDiscountMax" in store.docs.get("systemConfigs/pricing_rules")).toBe(false);
    expect("manualDiscountMax" in store.docs.get("pricing_rules_history/2").rules).toBe(false);
  });
  it("동시 예약 반영 2건(pendingRef 같음) -> 하나만 적용, 다른 하나 null", async () => {
    const pref = firestore.collection("systemConfigs").doc("pending_pricing_rules");
    store.docs.set("systemConfigs/pending_pricing_rules", { rules: DEFAULT_PRICING_RULES, effectiveFrom: "2026-10-01", scheduledBy: "bot" });
    const curDate = new Date("2026-10-02");
    expect(await savePricingRulesHistory({} as any, "scheduler", undefined, { pendingRef: pref as any, currentDate: curDate })).toBe(2);
    expect(await savePricingRulesHistory({} as any, "scheduler", undefined, { pendingRef: pref as any, currentDate: curDate })).toBeNull();
    expect(store.docs.has("systemConfigs/pending_pricing_rules")).toBe(false);
  });
  it("pending 없음 -> null·쓰기 0", async () => {
    const pref = firestore.collection("systemConfigs").doc("pending_pricing_rules");
    expect(await savePricingRulesHistory({} as any, "scheduler", undefined, { pendingRef: pref as any })).toBeNull();
  });
  it("이력 v4 이미 있음 -> 트랜잭션 실패·본문 미변경", async () => {
    store.docs.set("systemConfigs/pricing_rules", { version: 3 });
    store.docs.set("pricing_rules_history/4", { version: 4 });
    await expect(savePricingRulesHistory(DEFAULT_PRICING_RULES, "admin", undefined, { expectedVersion: 3 })).rejects.toThrow();
    expect(store.docs.get("systemConfigs/pricing_rules").version).toBe(3);
  });
  it("감사 쓰기 실패 -> 본문·이력 미변경", async () => {
    store.docs.set("systemConfigs/pricing_rules", { version: 3 });
    store.failAudit = true;
    await expect(savePricingRulesHistory(DEFAULT_PRICING_RULES, "admin", undefined, { expectedVersion: 3 })).rejects.toThrow();
    expect(store.docs.get("systemConfigs/pricing_rules").version).toBe(3);
    expect(store.docs.has("pricing_rules_history/4")).toBe(false);
  });
  it("커밋 후 invalidatePublicRead 실패해도 성공 반환", async () => {
    mockInvalidate.mockRejectedValueOnce(new Error("CACHE_DOWN"));
    expect(await savePricingRulesHistory(DEFAULT_PRICING_RULES, "admin", undefined, { expectedVersion: 1 })).toBe(2);
  });
  it("checkOutdatedLeads 호출 및 라우터 감사 1건(router 감사 0건)", async () => {
    const caller = pricingRulesRouter.createCaller({ user: { id: "p1", openId: "pres-1", role: "president", email: "p@c.kr" } } as any);
    const res = await caller.save({ rules: DEFAULT_PRICING_RULES, note: "router note", expectedVersion: 1 });
    expect(res.success && mockCheckOutdated).toBeTruthy();
    expect(store.auditLogs.filter((a) => a.action === "pricing_rules.save")).toHaveLength(0);
    const updateLogs = store.auditLogs.filter((a) => a.action === "pricing_rules.update");
    expect(updateLogs).toHaveLength(1);
    expect(updateLogs[0].actorId).toBe("pres-1");
  });

  describe("cron run-publications 오류 전파", () => {
    async function requestCron() {
      const app = express(); app.use(express.json()); registerCronRoutes(app);
      const srv = http.createServer(app); await new Promise<void>((r) => srv.listen(0, () => r()));
      const port = (srv.address() as AddressInfo).port;
      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/cron/run-publications`, { headers: { authorization: "Bearer test-cron-sec" } });
        return { status: res.status, body: await res.json() as any };
      } finally { await new Promise<void>((r) => srv.close(() => r())); }
    }
    it("applyScheduledPricing throw -> 500, capture 1회 및 capture 완료 후 응답", async () => {
      vi.spyOn(schedMod, "applyScheduledPricing").mockRejectedValue(new Error("SCHED_FAIL"));
      vi.spyOn(offHoursMod, "assignPendingOffHours").mockResolvedValue({ processed: 1 } as any);
      vi.spyOn(partnerAutoMod, "autoIssuePendingPartners").mockResolvedValue({ issued: 0 } as any);
      const res = await requestCron();
      expect(res.status).toBe(500);
      expect(captureState.finished && captureState.calls === 1 && !res.body.ok && res.body.pricing.error).toBe(true);
    });
    it("정상 -> 200", async () => {
      vi.spyOn(schedMod, "applyScheduledPricing").mockResolvedValue({ appliedRules: true, appliedTables: 1 });
      vi.spyOn(offHoursMod, "assignPendingOffHours").mockResolvedValue({ processed: 1 } as any);
      vi.spyOn(partnerAutoMod, "autoIssuePendingPartners").mockResolvedValue({ issued: 0 } as any);
      const res = await requestCron();
      expect(res.status).toBe(200);
      expect(res.body.ok && res.body.pricing.appliedRules).toBe(true);
    });
    it("offHours 만 실패 -> 200 및 capture 1회", async () => {
      vi.spyOn(schedMod, "applyScheduledPricing").mockResolvedValue({ appliedRules: false, appliedTables: 0 });
      vi.spyOn(offHoursMod, "assignPendingOffHours").mockRejectedValue(new Error("OFF_HOURS_FAIL"));
      vi.spyOn(partnerAutoMod, "autoIssuePendingPartners").mockResolvedValue({ issued: 0 } as any);
      const res = await requestCron();
      expect(res.status).toBe(200);
      expect(captureState.calls === 1 && res.body.ok && res.body.offHours.error).toBe(true);
    });
  });
});
