import { describe, it, expect, vi, beforeEach } from "vitest";

const store = new Map<string, any>();

function assertNoUndefined(obj: any, path = ""): void {
  if (obj === undefined) throw new Error(`Cannot use undefined in Firestore (${path || "root"})`);
  if (obj && typeof obj === "object" && !(obj instanceof Date)) {
    for (const [k, v] of Object.entries(obj)) assertNoUndefined(v, path ? `${path}.${k}` : k);
  }
}

const createSpy = vi.fn();
const setSpy = vi.fn();

function makeDocRef(path: string): any {
  return {
    path,
    id: path.split("/").pop(),
    get: async () => ({ exists: store.has(path), data: () => store.get(path) }),
    set: async (d: any) => {
      setSpy(d);
      assertNoUndefined(d);
      store.set(path, { ...d });
    },
    update: async (d: any) => {
      assertNoUndefined(d);
      store.set(path, { ...(store.get(path) || {}), ...d });
    },
    delete: async () => {
      store.delete(path);
    },
    create: async (d: any) => {
      createSpy(d);
      assertNoUndefined(d);
      if (store.has(path)) {
        const err: any = new Error("ALREADY_EXISTS");
        err.code = 6;
        throw err;
      }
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
    runTransaction: async (cb: (tx: any) => Promise<any>) =>
      cb({
        get: async (r: any) => r.get(),
        set: (r: any, d: any) => {
          setSpy(d);
          assertNoUndefined(d);
          store.set(r.path, { ...d });
        },
        update: (r: any, d: any) => {
          assertNoUndefined(d);
          store.set(r.path, { ...(store.get(r.path) || {}), ...d });
        },
        delete: (r: any) => {
          store.delete(r.path);
        },
        create: (r: any, d: any) => {
          createSpy(d);
          assertNoUndefined(d);
          if (store.has(r.path)) {
            const err: any = new Error("ALREADY_EXISTS");
            err.code = 6;
            throw err;
          }
          store.set(r.path, { ...d });
        },
      }),
  },
}));

const mockClaimAiJob = vi.fn();
const mockFailAiJob = vi.fn();
vi.mock("./db/aiJobClaim.js", () => ({
  claimAiJob: (...args: any[]) => mockClaimAiJob(...args),
  failAiJob: (...args: any[]) => mockFailAiJob(...args),
}));

const mockRecordLlmUsage = vi.fn();
vi.mock("./db/llmUsage.js", () => ({
  recordLlmUsage: (...args: any[]) => mockRecordLlmUsage(...args),
  summarizeLlmUsage: vi.fn(),
}));

import { llmOpsRouter } from "./routers/llmOps.js";
import { auditOnce } from "./db/settlementAudit.js";
import { computeTranslateHash, saveTranslateCache } from "./db/llmTranslateCache.js";

const presCtx = {
  user: { id: "p-1", openId: "pres-1", role: "president", email: "p@coway.test" },
} as any;

describe("IDM4C 검증 시험", () => {
  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
    store.set("systemConfigurations/llm.gemini", { valueJson: { apiKey: "test-gemini-key" } });
  });

  it("선점 직후 캐시가 생긴 경우 → Gemini fetch 0회·claim 해제 1회", async () => {
    const mockFetch = vi.fn();
    vi.stubGlobal("fetch", mockFetch);

    const input = { name: "코웨이 아이콘 정수기", targetLangs: ["en"] };
    const hash = computeTranslateHash(input.name, undefined, undefined, ["en"]);

    // 선점(claimAiJob) 직후 다른 프로세스에 의해 캐시가 저장된 레이스 컨디션 시뮬레이션
    mockClaimAiJob.mockImplementationOnce(async () => {
      await saveTranslateCache(hash, {
        results: { en: { name: "Coway Icon Water Purifier" } },
        failedLangs: [],
      });
      return { claimed: true, owner: "test-claim-owner-42" };
    });

    const caller = llmOpsRouter.createCaller(presCtx);
    const res = await caller.translateProductText(input);

    expect(res.ok).toBe(true);
    expect(res.results.en).toEqual({ name: "Coway Icon Water Purifier" });
    // 선점 직후 캐시 재조회로 유료 Gemini 호출 및 사용량 기록은 0회
    expect(mockFetch).toHaveBeenCalledTimes(0);
    expect(mockRecordLlmUsage).toHaveBeenCalledTimes(0);
    // 선점 해제(failAiJob) 1회 실행 확인
    expect(mockFailAiJob).toHaveBeenCalledTimes(1);
    expect(mockFailAiJob).toHaveBeenCalledWith("translate", hash, "test-claim-owner-42");

    // 캐시 감사 로그 기록 확인
    const audits = Array.from(store.values()).filter((d) => d.action === "llm.translate.cached");
    expect(audits.length).toBe(1);

    vi.unstubAllGlobals();
  });

  it("settlementAudit 같은 ID 두 번 → create 1 성공·두 번째 무시·set 호출 0", async () => {
    createSpy.mockClear();
    setSpy.mockClear();

    const auditId = "settle_confirm_2026-10_p1_unique-key";
    const payload = {
      action: "settlement.confirm",
      actorId: "pres-1",
      actorEmail: "p@coway.test",
      entityType: "settlement",
      entityId: "2026-10",
      beforeJson: null,
      afterJson: { confirmed: true },
    };

    // 첫 번째 호출: create 성공
    await expect(auditOnce(auditId, payload)).resolves.toBeUndefined();
    expect(store.has(`auditLogs/${auditId}`)).toBe(true);

    // 두 번째 호출: create 에서 ALREADY_EXISTS(code 6) 던지나 무시되어 성공 완료
    await expect(auditOnce(auditId, payload)).resolves.toBeUndefined();

    // 단언: create 2회 호출, set 호출 0회 (목 대체 경로 없음)
    expect(createSpy).toHaveBeenCalledTimes(2);
    expect(setSpy).toHaveBeenCalledTimes(0);
  });
});
