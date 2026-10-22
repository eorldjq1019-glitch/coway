import { describe, it, expect, vi, beforeEach } from "vitest";
import { DEFAULT_PRICING_RULES } from "../shared/pricing.js";
import { _resetMemoryPublicReadCache } from "./db/publicReadCache.js";
import * as pubCache from "./db/publicReadCache.js";
import * as monitoring from "./_core/monitoring.js";
import { PUBLIC_KEYS, loaderFor } from "./db/publicRefresh.js";
import { savePricingRulesHistory } from "./db/pricingHistory.js";
import { pricingRulesRouter } from "./routers/pricingRules.js";
import { loadPublicPricingRules } from "./db/pricingRulesRead.js";

const { mockState, mockSet, mockAdd } = vi.hoisted(() => ({
  mockState: {
    docData: { exists: false } as { exists: boolean; data?: () => any },
    docThrow: null as Error | null,
    getCalls: 0,
  },
  mockSet: vi.fn().mockResolvedValue(undefined),
  mockAdd: vi.fn().mockResolvedValue({ id: "audit-1" }),
}));

vi.mock("./_core/firestore.js", () => {
  const collectionObj: any = {
    doc: vi.fn((id?: string) => ({
      id: id || "auto-id",
      get: vi.fn(async () => {
        mockState.getCalls++;
        if (mockState.docThrow) throw mockState.docThrow;
        return mockState.docData;
      }),
      set: mockSet,
      create: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
    })),
    get: vi.fn().mockResolvedValue({ docs: [] }),
    where: vi.fn(() => collectionObj),
    limit: vi.fn(() => collectionObj),
    orderBy: vi.fn(() => collectionObj),
    add: mockAdd,
  };
  return {
    firestore: {
      collection: vi.fn(() => collectionObj),
      runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
        const tx = {
          get: vi.fn(async (ref: any) => (ref?.get ? ref.get() : mockState.docData)),
          set: mockSet,
          create: vi.fn(),
          delete: vi.fn(),
        };
        return cb(tx);
      }),
    },
  };
});

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get() { return null; }
    async set() { return "OK"; }
    async del() { return 1; }
    async sadd() { return 1; }
    async smembers() { return []; }
  },
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => false,
  getSupabaseClient: () => ({}),
}));

describe("PRC2: 공개 가격 규칙 캐시 경로 및 무효화", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    _resetMemoryPublicReadCache();
    mockState.docData = { exists: false };
    mockState.docThrow = null;
    mockState.getCalls = 0;
  });

  it("1. get 두 번 호출 → Firestore get 1회(두 번째는 캐시)", async () => {
    mockState.docData = { exists: true, data: () => ({ autoDebitDiscount: 2000, version: 4 }) };
    const caller = pricingRulesRouter.createCaller({} as any);

    const res1 = await caller.get();
    const res2 = await caller.get();

    expect(res1.autoDebitDiscount).toBe(2000);
    expect(res2.autoDebitDiscount).toBe(2000);
    expect(mockState.getCalls).toBe(1);
  });

  it("2. 문서 없음 → 기본값", async () => {
    mockState.docData = { exists: false };
    const caller = pricingRulesRouter.createCaller({} as any);

    const res = await caller.get();
    expect(res).toEqual(DEFAULT_PRICING_RULES);
  });

  it("3. Firestore throw + 캐시 없음 → SERVICE_UNAVAILABLE·captureServerError", async () => {
    mockState.docThrow = new Error("FIRESTORE_UNAVAILABLE");
    const captureSpy = vi.spyOn(monitoring, "captureServerError");
    const caller = pricingRulesRouter.createCaller({} as any);

    await expect(caller.get()).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
    });
    expect(captureSpy).toHaveBeenCalled();
  });

  it("4. savePricingRulesHistory 뒤 invalidatePublicRead('pricing') 1회", async () => {
    const invSpy = vi.spyOn(pubCache, "invalidatePublicRead").mockResolvedValue(undefined);

    await savePricingRulesHistory(DEFAULT_PRICING_RULES, "admin", "test save");
    expect(invSpy).toHaveBeenCalledWith("pricing");
    expect(invSpy).toHaveBeenCalledTimes(1);
  });

  it("5. 무효화 throw → 저장은 성공", async () => {
    vi.spyOn(pubCache, "invalidatePublicRead").mockRejectedValueOnce(new Error("INVALIDATE_FAIL"));
    const captureSpy = vi.spyOn(monitoring, "captureServerError");

    const newVersion = await savePricingRulesHistory(DEFAULT_PRICING_RULES, "admin", "test save");
    expect(newVersion).toBe((DEFAULT_PRICING_RULES.version || 1) + 1);
    expect(captureSpy).toHaveBeenCalled();
  });

  it("6. PUBLIC_KEYS 에 pricing:rules 있고 loaderFor 가 함수를 돌려줌", async () => {
    expect(PUBLIC_KEYS["pricing:rules"]).toBe("pricing");

    const loader = await loaderFor("pricing:rules");
    expect(typeof loader).toBe("function");

    mockState.docData = { exists: true, data: () => ({ autoDebitDiscount: 1500, version: 3 }) };
    const loaded = await loader!();
    expect(loaded.autoDebitDiscount).toBe(1500);
    expect(loaded.version).toBe(3);
    expect(loaded.registrationFee).toBe(DEFAULT_PRICING_RULES.registrationFee);
  });

  it("7. [PRC2B] 문서에 updatedBy·updatedAt·internalNote 등 내부 필드가 있어도 결과에 없음", async () => {
    mockState.docData = {
      exists: true,
      data: () => ({
        autoDebitDiscount: 2500,
        version: 5,
        updatedBy: "manager-open-id-1234",
        updatedAt: { seconds: 1700000000, nanoseconds: 0 },
        internalNote: "비밀 메모",
      }),
    };
    const loaded = await loadPublicPricingRules();
    expect(loaded.autoDebitDiscount).toBe(2500);
    expect(loaded.version).toBe(5);
    expect("updatedBy" in loaded).toBe(false);
    expect("updatedAt" in loaded).toBe(false);
    expect("internalNote" in loaded).toBe(false);
    expect((loaded as any).updatedBy).toBeUndefined();
    expect((loaded as any).updatedAt).toBeUndefined();
    expect((loaded as any).internalNote).toBeUndefined();
  });

  it("8. [PRC2C] 형식이 틀린 필드는 기본값, 정상 필드는 문서 값 유지, 오류 보고에 키 이름만 포함", async () => {
    mockState.docData = {
      exists: true,
      data: () => ({
        autoDebitDiscount: "invalid_not_a_number",
        registrationFee: 200000,
        version: 7,
      }),
    };
    const captureSpy = vi.spyOn(monitoring, "captureServerError");
    const loaded = await loadPublicPricingRules();

    expect(loaded.autoDebitDiscount).toBe(DEFAULT_PRICING_RULES.autoDebitDiscount);
    expect(loaded.registrationFee).toBe(200000);
    expect(loaded.version).toBe(7);
    expect(captureSpy).toHaveBeenCalledTimes(1);

    const [err, meta] = captureSpy.mock.calls[0] as [any, any];
    expect(meta?.invalidKeys).toEqual(["autoDebitDiscount"]);
    expect(meta).not.toHaveProperty("value");
    expect(meta).not.toHaveProperty("values");
    expect(JSON.stringify(meta)).not.toContain("invalid_not_a_number");
  });
});
