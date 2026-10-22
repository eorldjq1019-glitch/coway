import { describe, it, expect, vi, beforeEach } from "vitest";

const store = new Map<string, any>();

function assertNoUndefined(obj: any, path = ""): void {
  if (obj === undefined) throw new Error(`Cannot use undefined in Firestore (${path || "root"})`);
  if (obj && typeof obj === "object" && !(obj instanceof Date)) {
    for (const [k, v] of Object.entries(obj)) assertNoUndefined(v, path ? `${path}.${k}` : k);
  }
}

function makeDocRef(path: string): any {
  return {
    path, id: path.split("/").pop(),
    get: async () => ({ exists: store.has(path), data: () => store.get(path) }),
    set: async (d: any) => { assertNoUndefined(d); store.set(path, { ...d }); },
    update: async (d: any) => { assertNoUndefined(d); store.set(path, { ...(store.get(path) || {}), ...d }); },
    delete: async () => { store.delete(path); },
    create: async (d: any) => {
      assertNoUndefined(d);
      if (store.has(path)) { const err: any = new Error("ALREADY_EXISTS"); err.code = 6; throw err; }
      store.set(path, { ...d });
    },
  };
}

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => ({
      doc: (id: string) => makeDocRef(`${col}/${id}`),
      add: async (d: any) => {
        assertNoUndefined(d);
        const p = `${col}/gen_${Math.random().toString(36).slice(2, 8)}`;
        store.set(p, { ...d });
        return makeDocRef(p);
      },
    }),
    runTransaction: async (cb: (tx: any) => Promise<any>) => cb({
      get: async (r: any) => r.get(),
      set: (r: any, d: any) => { assertNoUndefined(d); store.set(r.path, { ...d }); },
      update: (r: any, d: any) => { assertNoUndefined(d); store.set(r.path, { ...(store.get(r.path) || {}), ...d }); },
      delete: (r: any) => { store.delete(r.path); },
      create: (r: any, d: any) => {
        assertNoUndefined(d);
        if (store.has(r.path)) { const err: any = new Error("ALREADY_EXISTS"); err.code = 6; throw err; }
        store.set(r.path, { ...d });
      },
    }),
  },
}));

const mockPayAllRemaining = vi.fn();
vi.mock("./db/rewardPayout.js", () => ({ payAllRemaining: (...args: any[]) => mockPayAllRemaining(...args) }));
vi.mock("./db/featureFlags.js", () => ({
  listFeatureFlags: async () => [],
  listFeatureFlagsWithState: async () => ({ flags: [], state: "fresh" }),
}));
vi.mock("./db/llmUsage.js", () => ({ recordLlmUsage: vi.fn(), summarizeLlmUsage: vi.fn() }));

import { llmOpsRouter } from "./routers/llmOps.js";
import { partnerSettlementRouter } from "./routers/partnerSettlementRouter.js";
import { auditOnce } from "./db/settlementAudit.js";
import { computeTranslateHash } from "./db/llmTranslateCache.js";

const presCtx = { user: { id: "p-1", openId: "pres-1", role: "president", email: "p@coway.test" } } as any;

describe("IDM4B 통합 검증 시험", () => {
  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
    store.set("systemConfigurations/llm.gemini", { valueJson: { apiKey: "test-gemini-key" } });
  });

  it("spec1·spec2 없는 제품 번역 → 성공·캐시 저장 1·Gemini 1", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: JSON.stringify({ en: { name: "Coway Noble Water" } }) }] } }],
        usageMetadata: { promptTokenCount: 15, candidatesTokenCount: 15 },
      }),
    });
    vi.stubGlobal("fetch", mockFetch);
    const caller = llmOpsRouter.createCaller(presCtx);
    const res = await caller.translateProductText({ name: "코웨이 노블 정수기", targetLangs: ["en"] });

    expect(res.ok).toBe(true);
    expect(res.results.en).toEqual({ name: "Coway Noble Water" });
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const hash = computeTranslateHash("코웨이 노블 정수기", undefined, undefined, ["en"]);
    const cacheDoc = store.get(`llmCache/translate_${hash}`);
    expect(cacheDoc).toBeDefined();
    expect(cacheDoc.results.en).toEqual({ name: "Coway Noble Water" });
    expect(Object.keys(cacheDoc.results.en)).toEqual(["name"]);
    vi.unstubAllGlobals();
  });

  it("같은 입력 재요청 24시간 안 → Gemini 0 / 25시간 뒤 → Gemini 1", async () => {
    let callCount = 0;
    const mockFetch = vi.fn().mockImplementation(async () => {
      callCount++;
      return {
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: JSON.stringify({ en: { name: `Coway Purifier v${callCount}` } }) }] } }],
          usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 10 },
        }),
      };
    });
    vi.stubGlobal("fetch", mockFetch);
    const caller = llmOpsRouter.createCaller(presCtx);
    const input = { name: "코웨이 정수기", targetLangs: ["en"] };

    const r1 = await caller.translateProductText(input);
    expect(r1.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const r2 = await caller.translateProductText(input);
    expect(r2.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const hash = computeTranslateHash(input.name, undefined, undefined, ["en"]);
    const oldCache = store.get(`llmCache/translate_${hash}`);
    store.set(`llmCache/translate_${hash}`, { ...oldCache, createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000) });

    const r3 = await caller.translateProductText(input);
    expect(r3.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });

  it("failedLangs 있음 → 캐시 저장 0·재요청 시 Gemini 1", async () => {
    let callCount = 0;
    const mockFetch = vi.fn().mockImplementation(async () => {
      callCount++;
      return {
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: JSON.stringify({ en: { name: "Coway Air" } }) }] } }],
          usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 10 },
        }),
      };
    });
    vi.stubGlobal("fetch", mockFetch);
    const caller = llmOpsRouter.createCaller(presCtx);
    const input = { name: "코웨이 공기청정기", targetLangs: ["en", "ja"] };

    const r1 = await caller.translateProductText(input);
    expect(r1.ok).toBe(true);
    expect(r1.failedLangs).toEqual(["ja"]);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const hash = computeTranslateHash(input.name, undefined, undefined, ["en", "ja"]);
    expect(store.has(`llmCache/translate_${hash}`)).toBe(false);

    const r2 = await caller.translateProductText(input);
    expect(r2.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });

  it("정산 감사 같은 ID 두 번 → create 1 성공·두 번째 ALREADY_EXISTS 무시", async () => {
    const auditId = "settle_confirm_2026-09_all_test-key";
    const payload = { action: "settlement.confirm", actorId: "pres-1", actorEmail: "p@coway.test", entityType: "settlement", entityId: "2026-09" };
    await auditOnce(auditId, payload);
    expect(store.has(`auditLogs/${auditId}`)).toBe(true);
    await expect(auditOnce(auditId, payload)).resolves.toBeUndefined();
  });

  it("markPaid: paidCount 0 → 감사 0, paidCount > 0 → 감사 ID 건수 반영", async () => {
    const caller = partnerSettlementRouter.createCaller(presCtx);

    mockPayAllRemaining.mockResolvedValueOnce({ paidCount: 0, failed: [] });
    const r1 = await caller.markPaid({ yearMonth: "2026-09" });
    expect(r1.success).toBe(true);
    expect(r1.paidCount).toBe(0);
    const audits0 = Array.from(store.keys()).filter((k) => k.startsWith("auditLogs/settle_markPaid_2026-09"));
    expect(audits0.length).toBe(0);

    mockPayAllRemaining.mockResolvedValueOnce({ paidCount: 4, failed: [] });
    const r2 = await caller.markPaid({ yearMonth: "2026-09" });
    expect(r2.success).toBe(true);
    expect(r2.paidCount).toBe(4);
    const expectedId = "auditLogs/settle_markPaid_2026-09_4_nokey";
    expect(store.has(expectedId)).toBe(true);
    expect(store.get(expectedId).afterJson.paidCount).toBe(4);
  });
});
