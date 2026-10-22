import { describe, it, expect, vi, beforeEach } from "vitest";
import { DEFAULT_PRICING_RULES } from "../shared/pricing.js";
import { _resetMemoryPublicReadCache } from "./db/publicReadCache.js";
import { pricingRulesRouter } from "./routers/pricingRules.js";

const { mockState, mockSet } = vi.hoisted(() => ({
  mockState: {
    docData: { exists: false } as { exists: boolean; data?: () => any },
    docThrow: null as Error | null,
    getCalls: 0,
  },
  mockSet: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./_core/firestore.js", () => {
  const collectionObj: any = {
    doc: vi.fn(() => ({
      get: vi.fn(async () => {
        mockState.getCalls++;
        if (mockState.docThrow) throw mockState.docThrow;
        return mockState.docData;
      }),
      set: mockSet,
    })),
    get: vi.fn().mockResolvedValue({ docs: [] }),
    where: vi.fn(() => collectionObj),
    limit: vi.fn(() => collectionObj),
    orderBy: vi.fn(() => collectionObj),
  };
  return {
    firestore: {
      collection: vi.fn(() => collectionObj),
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

describe("pricingRules.failure: 장애 시 안전 동작", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    _resetMemoryPublicReadCache();
    mockState.docData = { exists: false };
    mockState.docThrow = null;
    mockState.getCalls = 0;
  });

  it("1. Firestore throw + stale 캐시 있음 → 그 값(stale 값의 registrationFee 를 DEFAULT 와 다르게)", async () => {
    const customFee = 99999;
    expect(DEFAULT_PRICING_RULES.registrationFee).not.toBe(customFee);
    mockState.docData = {
      exists: true,
      data: () => ({ ...DEFAULT_PRICING_RULES, registrationFee: customFee }),
    };

    const caller = pricingRulesRouter.createCaller({} as any);
    const firstRes = await caller.get();
    expect(firstRes.registrationFee).toBe(customFee);

    mockState.docThrow = new Error("Firestore down");
    const secondRes = await caller.get();
    expect(secondRes.registrationFee).toBe(customFee);
    expect(secondRes.registrationFee).not.toBe(DEFAULT_PRICING_RULES.registrationFee);
  });

  it("2. Firestore throw + 캐시 없음 → SERVICE_UNAVAILABLE, 내부 원인 문구 노출 금지", async () => {
    mockState.docThrow = new Error("Firestore https://firestore.googleapis.com missing index query error");
    const caller = pricingRulesRouter.createCaller({} as any);

    let error: any;
    try {
      await caller.get();
    } catch (e) {
      error = e;
    }

    expect(error).toBeDefined();
    expect(error.code).toBe("SERVICE_UNAVAILABLE");
    expect(error.message).toBe("가격 정보를 잠시 불러올 수 없습니다");
    expect(error.message).not.toMatch(/Firestore|index|https:\/\//);
  });

  it("3. 문서 없음 → DEFAULT", async () => {
    mockState.docData = { exists: false };
    const caller = pricingRulesRouter.createCaller({} as any);

    const res = await caller.get();
    expect(res).toEqual(DEFAULT_PRICING_RULES);
  });

  it("4. 성공 후 Firestore throw 시 stale 키가 DEFAULT 로 덮이지 않음", async () => {
    mockState.docData = {
      exists: true,
      data: () => ({
        ...DEFAULT_PRICING_RULES,
        autoDebitDiscount: 7777,
        registrationFee: 8888,
      }),
    };
    const caller = pricingRulesRouter.createCaller({} as any);
    const first = await caller.get();
    expect(first.autoDebitDiscount).toBe(7777);

    mockState.docThrow = new Error("Firestore connection lost");
    const second = await caller.get();
    expect(second.autoDebitDiscount).toBe(7777);
    expect(second.registrationFee).toBe(8888);
  });
});
