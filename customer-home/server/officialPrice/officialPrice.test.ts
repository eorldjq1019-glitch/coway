// customer-home/server/officialPrice/officialPrice.test.ts
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import express from "express";
import { parseOfficial } from "./parseOfficial.js";
import { diffPrices } from "./diffPrices.js";
import { runOfficialPriceCycle } from "./runCycle.js";
import { registerCronOfficialPriceRoutes } from "../_core/cronOfficialPriceRoutes.js";
import { appRouter } from "../routers.js";
import { ENV } from "../_core/env.js";
import { applyOfficialItems } from "./applyOfficial.js";

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        get: vi.fn().mockResolvedValue({ exists: false }),
        set: vi.fn().mockResolvedValue(undefined),
      })),
    })),
  },
}));

// Mock applyOfficialItems inside router tests if needed
vi.mock("./applyOfficial.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./applyOfficial.js")>();
  return {
    ...actual,
    applyOfficialItems: vi.fn(actual.applyOfficialItems),
  };
});

describe("1. parseOfficial", () => {
  const fixture101 = [
    { contractid: "1", usedutymonth: "", orgmonthamt: "2060000", modelno: "CHP-5700R", usetp: "" },
    { contractid: "2", usedutymonth: "72", orgmonthamt: "52900", modelno: "CHP-5700R", usetp: "B" },
    { contractid: "2", usedutymonth: "60", orgmonthamt: "54400", modelno: "CHP-5700R", usetp: "B" },
    { contractid: "2", usedutymonth: "36", orgmonthamt: "56900", modelno: "CHP-5700R", usetp: "B" },
  ];

  const fixture212 = [
    { contractid: "1", usedutymonth: "", orgmonthamt: "1700000", modelno: "CHP-3140N", usetp: "" },
    { contractid: "2", usedutymonth: "84", orgmonthamt: "39400", modelno: "CHP-3140N", usetp: "G" },
    { contractid: "2", usedutymonth: "72", orgmonthamt: "40900", modelno: "CHP-3140N", usetp: "G" },
    { contractid: "2", usedutymonth: "72", orgmonthamt: "43900", modelno: "CHP-3140N", usetp: "E" },
  ];

  it("픽스처 -> 셀 파싱 및 contractid 1 제외", () => {
    const res101 = parseOfficial(fixture101);
    expect(res101.cells["general:72:visit"]).toBe(52900);
    expect(res101.cells["general:60:visit"]).toBe(54400);
    expect(res101.cells["general:36:visit"]).toBe(56900);
    expect(res101.modelnos).toContain("CHP-5700R");
    expect(res101.conflicts).toHaveLength(0);
    expect(Object.keys(res101.cells)).toHaveLength(3);

    const res212 = parseOfficial(fixture212);
    expect(res212.cells["general:84:self"]).toBe(39400);
    expect(res212.cells["general:72:self"]).toBe(40900);
    expect(res212.cells["general:72:visit"]).toBe(43900);
    expect(res212.modelnos).toContain("CHP-3140N");
  });

  it("같은 키에 값이 다르면 cells에서 제외되고 conflicts에 추가", () => {
    const conflictList = [
      { contractid: "2", usedutymonth: "72", orgmonthamt: "40000", modelno: "M-1", usetp: "B" },
      { contractid: "2", usedutymonth: "72", orgmonthamt: "42000", modelno: "M-1", usetp: "B" },
      { contractid: "2", usedutymonth: "60", orgmonthamt: "35000", modelno: "M-1", usetp: "B" },
    ];
    const res = parseOfficial(conflictList);
    expect(res.cells["general:72:visit"]).toBeUndefined();
    expect(res.conflicts).toContain("general:72:visit");
    expect(res.cells["general:60:visit"]).toBe(35000);
  });
});

describe("2. diffPrices", () => {
  const baseMapping = { prdno: 101, models: ["CHP-5700R"] };

  it("6 종류 (changed, new, missing, unknown_care, conflict, term_unsupported) 판정", () => {
    const product = {
      id: "prod-1",
      priceTable: {
        version: 1,
        cells: {
          "general:72:visit": { monthlyFee: 50000 },
          "general:60:visit": { monthlyFee: 45000 }, // will be missing in official
        },
      },
    };

    const official = {
      cells: {
        "general:72:visit": 52900, // changed (50000 -> 52900)
        "general:84:self": 39400,  // new
        "general:72:unknown": 41000, // unknown_care
        "general:48:visit": 40000, // term_unsupported (48 not in 36,60,72,84,108)
      },
      modelnos: ["CHP-5700R"],
      conflicts: ["general:36:visit"], // conflict
    };

    const diff = diffPrices(product, official, baseMapping);
    expect(diff.fetchErrors).toHaveLength(0);

    const kinds = diff.items.map((i) => i.kind);
    expect(kinds).toContain("changed");
    expect(kinds).toContain("new");
    expect(kinds).toContain("missing");
    expect(kinds).toContain("unknown_care");
    expect(kinds).toContain("conflict");
    expect(kinds).toContain("term_unsupported");

    const changedItem = diff.items.find((i) => i.kind === "changed");
    expect(changedItem?.ours).toBe(50000);
    expect(changedItem?.official).toBe(52900);

    const missingItem = diff.items.find((i) => i.kind === "missing");
    expect(missingItem?.key).toBe("general:60:visit");
    expect(missingItem?.ours).toBe(45000);
  });

  it("모델 불일치 -> fetchErrors", () => {
    const product = { id: "p1", priceTable: { version: 1, cells: {} } };
    const official = { cells: {}, modelnos: ["UNMATCHED-MODEL"], conflicts: [] };
    const diff = diffPrices(product, official, baseMapping);
    expect(diff.fetchErrors).toContain("모델 불일치");
    expect(diff.items).toHaveLength(0);
  });

  it("유형 고르기: 1개 일치 -> typeIndex, 0개/2개 일치 -> fetchErrors, typeOptions 없음 -> 루트", () => {
    const prodNoType = { id: "p0", priceTable: { version: 2, cells: {} } };
    const official = { cells: { "general:72:visit": 50000 }, modelnos: ["CHP-5700R"], conflicts: [] };
    const diffRoot = diffPrices(prodNoType, official, baseMapping);
    expect(diffRoot.items[0].typeIndex).toBeNull();
    expect(diffRoot.items[0].baseVersion).toBe(2);

    const prodWithType = {
      id: "p1",
      typeOptions: [
        { typeLabel: "A", officialModelCodes: ["OTHER"], priceTable: { version: 10, cells: {} } },
        { typeLabel: "B", officialModelCodes: ["CHP-5700R"], priceTable: { version: 20, cells: {} } },
      ],
    };
    const diffMatched = diffPrices(prodWithType, official, baseMapping);
    expect(diffMatched.items[0].typeIndex).toBe(1);
    expect(diffMatched.items[0].baseVersion).toBe(20);

    const prodZeroMatch = {
      id: "p2",
      typeOptions: [
        { typeLabel: "A", officialModelCodes: ["OTHER-1"], priceTable: { version: 1, cells: {} } },
      ],
    };
    const diffZero = diffPrices(prodZeroMatch, official, baseMapping);
    expect(diffZero.fetchErrors).toContain("유형 불일치");

    const prodTwoMatch = {
      id: "p3",
      typeOptions: [
        { typeLabel: "A", officialModelCodes: ["CHP-5700R"], priceTable: { version: 1, cells: {} } },
        { typeLabel: "B", officialModelCodes: ["CHP-5700R"], priceTable: { version: 2, cells: {} } },
      ],
    };
    const diffTwo = diffPrices(prodTwoMatch, official, baseMapping);
    expect(diffTwo.fetchErrors).toContain("유형 모호");
  });
});

describe("3. runCycle", () => {
  class MockRedis {
    store = new Map<string, any>();
    incrCounts = new Map<string, number>();
    delCounts = new Map<string, number>();
    async get(k: string) { return this.store.get(k) ?? null; }
    async set(k: string, v: any, opts?: any) {
      if (opts?.nx && this.store.has(k)) return null;
      this.store.set(k, v);
      return "OK";
    }
    async del(k: string) {
      const c = (this.delCounts.get(k) ?? 0) + 1;
      this.delCounts.set(k, c);
      this.store.delete(k);
      return 1;
    }
    async incr(k: string) {
      const c = (this.incrCounts.get(k) ?? 0) + 1;
      this.incrCounts.set(k, c);
      return c;
    }
    async expire() { return 1; }
  }

  const makeMockDb = (productExists = true) => ({
    collection: (name: string) => ({
      doc: (id: string) => ({
        get: async () => ({
          exists: productExists,
          data: () => ({ id, priceTable: { version: 1, cells: {} } }),
        }),
        set: async (data: any) => {},
      }),
    }),
  });

  it("잠금 중이면 fetch 0회 ({skipped: 'locked'})", async () => {
    const redis = new MockRedis();
    redis.store.set("officialPrice:lock", "1");
    const fetchFn = vi.fn();

    const res = await runOfficialPriceCycle({
      redis,
      fetchFn: fetchFn as any,
    });

    expect(res).toEqual({ skipped: "locked" });
    expect(fetchFn).toHaveBeenCalledTimes(0);
  });

  it("Redis 장애면 fetch 0회 ({error})", async () => {
    const redis = {
      set: async () => { throw new Error("REDIS_CONNECTION_FAIL"); },
    };
    const fetchFn = vi.fn();

    const res = await runOfficialPriceCycle({
      redis,
      fetchFn: fetchFn as any,
    });

    expect(res.error).toBeDefined();
    expect(fetchFn).toHaveBeenCalledTimes(0);
  });

  it("6일 안 재실행 금지, 6일 지나면 새 바퀴 시작", async () => {
    const redis = new MockRedis();
    const now = 1700000000000;
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      vipList: [{ contractid: "2", usedutymonth: "72", orgmonthamt: "50000", modelno: "M1", usetp: "B" }],
    });

    // 5 days ago
    redis.store.set("officialPrice:lastCycleAt", new Date(now - 5 * 86400 * 1000).toISOString());
    const resRecent = await runOfficialPriceCycle({
      redis,
      fetchFn: fetchFn as any,
      nowFn: () => now,
      map: { p1: { prdno: 101, models: ["M1"] } },
      firestore: makeMockDb() as any,
    });
    expect(resRecent).toEqual({ done: true, skipped: "recent" });
    expect(fetchFn).toHaveBeenCalledTimes(0);

    // 7 days ago -> runs
    redis.store.set("officialPrice:lastCycleAt", new Date(now - 7 * 86400 * 1000).toISOString());
    const resRun = await runOfficialPriceCycle({
      redis,
      fetchFn: fetchFn as any,
      nowFn: () => now,
      map: { p1: { prdno: 101, models: ["M1"] } },
      firestore: makeMockDb() as any,
    });
    expect(resRun.done).toBe(true);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("15개 상한 (20개 중 15개만 요청)", async () => {
    const redis = new MockRedis();
    const map: any = {};
    for (let i = 1; i <= 20; i++) {
      map[`prod-${i}`] = { prdno: i, models: [`M${i}`] };
    }

    const sleepFn = vi.fn().mockResolvedValue(undefined);
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      vipList: [{ contractid: "2", usedutymonth: "72", orgmonthamt: "50000", modelno: "M", usetp: "B" }],
    });

    const res = await runOfficialPriceCycle({
      redis,
      fetchFn: fetchFn as any,
      sleepFn,
      map,
      firestore: makeMockDb() as any,
      nowFn: () => 1700000000000,
    });

    expect(res.done).toBe(false);
    expect(res.cursor).toBe(15);
    expect(fetchFn).toHaveBeenCalledTimes(15);
    expect(sleepFn).toHaveBeenCalledTimes(14);
    expect(sleepFn).toHaveBeenCalledWith(1200);
  });

  it("연속 fetch 시작 시각 간격 ≥ 1200ms 를 시각 배열로 단언", async () => {
    const redis = new MockRedis();
    const map: any = {};
    for (let i = 1; i <= 8; i++) {
      map[`prod-${i}`] = { prdno: i, models: [`M${i}`] };
    }

    let currentTime = 1700000000000;
    const nowFn = () => currentTime;
    const sleepFn = vi.fn().mockImplementation(async (ms: number) => {
      currentTime += ms;
    });

    const fetchStartTimes: number[] = [];
    const fetchFn = vi.fn().mockImplementation(async () => {
      fetchStartTimes.push(currentTime);
      return {
        ok: true,
        vipList: [{ contractid: "2", usedutymonth: "72", orgmonthamt: "50000", modelno: "M", usetp: "B" }],
      };
    });

    const res = await runOfficialPriceCycle({
      redis,
      fetchFn: fetchFn as any,
      sleepFn,
      map,
      firestore: makeMockDb() as any,
      nowFn,
    });

    expect(fetchFn).toHaveBeenCalledTimes(8);
    expect(fetchStartTimes).toHaveLength(8);
    for (let i = 1; i < fetchStartTimes.length; i++) {
      expect(fetchStartTimes[i] - fetchStartTimes[i - 1]).toBeGreaterThanOrEqual(1200);
    }
    expect(sleepFn).toHaveBeenCalledTimes(7);
    expect(sleepFn).toHaveBeenCalledWith(1200);
  });

  it("22초 예산 근처에서 다음 fetch 를 시작하지 않음 (시작 시각 단언)", async () => {
    const redis = new MockRedis();
    const map: any = {
      p1: { prdno: 1, models: ["M1"] },
      p2: { prdno: 2, models: ["M2"] },
      p3: { prdno: 3, models: ["M3"] },
    };

    let currentTime = 1000;
    const nowFn = () => currentTime;
    const sleepFn = vi.fn().mockImplementation(async (ms: number) => {
      currentTime += ms;
    });

    const fetchStartTimes: number[] = [];
    const fetchFn = vi.fn().mockImplementation(async () => {
      fetchStartTimes.push(currentTime);
      currentTime += 15000; // elapsed = 15000, remaining = 22000 - 15000 = 7000 < 8200
      return { ok: true, vipList: [] };
    });

    const res = await runOfficialPriceCycle({
      redis,
      fetchFn: fetchFn as any,
      sleepFn,
      nowFn,
      map,
      firestore: makeMockDb() as any,
    });

    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchStartTimes).toEqual([1000]); // 1번째 시작 시각은 1000, 2번째는 시작되지 않음
    expect(res.done).toBe(false);
    expect(res.cursor).toBe(1);
  });

  it("Firestore get 이 끝나지 않을 때 시한으로 끝남 ({ partial: true, reason: 'deadline' })", async () => {
    vi.useFakeTimers();
    try {
      const redis = new MockRedis();
      const map: any = { p1: { prdno: 1, models: ["M1"] } };
      const hangingDb = {
        collection: () => ({
          doc: () => ({
            get: () => new Promise(() => {}), // never resolves
            set: async () => {},
          }),
        }),
      };
      const fetchFn = vi.fn().mockResolvedValue({
        ok: true,
        vipList: [{ contractid: "2", usedutymonth: "72", orgmonthamt: "50000", modelno: "M1", usetp: "B" }],
      });

      const cyclePromise = runOfficialPriceCycle({
        redis,
        fetchFn: fetchFn as any,
        firestore: hangingDb as any,
        map,
      });

      await vi.advanceTimersByTimeAsync(31000);
      const res = await cyclePromise;
      expect(res).toEqual({ partial: true, reason: "deadline" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("잠금: 남의 토큰이 있으면 DEL 0회·자기 토큰이면 1회", async () => {
    // 1) 자기 토큰이면 DEL 1회
    const redisMine = new MockRedis();
    const fetchFn = vi.fn().mockResolvedValue({ ok: true, vipList: [] });
    await runOfficialPriceCycle({
      redis: redisMine,
      fetchFn: fetchFn as any,
      map: { p1: { prdno: 1, models: ["M1"] } },
      firestore: makeMockDb() as any,
    });
    expect(redisMine.delCounts.get("officialPrice:lock")).toBe(1);

    // 2) 남의 토큰이 있으면 DEL 0회
    const redisOthers = new MockRedis();
    const fetchFnHijack = vi.fn().mockImplementation(async () => {
      redisOthers.store.set("officialPrice:lock", "other-token-hijacked");
      return { ok: true, vipList: [] };
    });
    await runOfficialPriceCycle({
      redis: redisOthers,
      fetchFn: fetchFnHijack as any,
      map: { p1: { prdno: 1, models: ["M1"] } },
      firestore: makeMockDb() as any,
    });
    expect(redisOthers.delCounts.get("officialPrice:lock") ?? 0).toBe(0);
    expect(redisOthers.store.get("officialPrice:lock")).toBe("other-token-hijacked");
  });

  it("800 상한 (실패 포함) 초과 시 중단", async () => {
    const redis = new MockRedis();
    const map: any = {
      p1: { prdno: 1, models: ["M1"] },
      p2: { prdno: 2, models: ["M2"] },
    };

    redis.incrCounts.set("officialPrice:reqcount:" + new Date(1000).toISOString(), 800);
    const fetchFn = vi.fn().mockResolvedValue({ ok: true, vipList: [] });

    const res = await runOfficialPriceCycle({
      redis,
      fetchFn: fetchFn as any,
      nowFn: () => 1000,
      map,
      firestore: makeMockDb() as any,
    });

    expect(fetchFn).toHaveBeenCalledTimes(0);
  });
});

describe("4. cronOfficialPriceRoutes", () => {
  let server: any;
  let baseUrl = "";
  const app = express();
  app.use(express.json());
  registerCronOfficialPriceRoutes(app);

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const port = (server.address() as any).port;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("비밀값 미설정 시 503", async () => {
    const prev = ENV.cronSecret;
    try {
      (ENV as any).cronSecret = "";
      const res = await fetch(`${baseUrl}/api/cron/official-prices`, { method: "POST" });
      expect(res.status).toBe(503);
      const body = await res.json();
      expect(body.error).toBe("CRON_SECRET_UNSET");
    } finally {
      (ENV as any).cronSecret = prev;
    }
  });

  it("토큰 없음/틀림 401, 맞으면 200", async () => {
    const prev = ENV.cronSecret;
    const runCycleModule = await import("./runCycle.js");
    const origRun = runCycleModule.runOfficialPriceCycle;
    try {
      (ENV as any).cronSecret = "valid-secret-token";
      const noAuth = await fetch(`${baseUrl}/api/cron/official-prices`, { method: "POST" });
      expect(noAuth.status).toBe(401);

      const wrongAuth = await fetch(`${baseUrl}/api/cron/official-prices`, {
        method: "POST",
        headers: { Authorization: "Bearer invalid-token" },
      });
      expect(wrongAuth.status).toBe(401);

      // Mock runOfficialPriceCycle for success path
      vi.spyOn(runCycleModule, "runOfficialPriceCycle").mockResolvedValue({ done: true });

      const rightAuth = await fetch(`${baseUrl}/api/cron/official-prices`, {
        method: "POST",
        headers: { Authorization: "Bearer valid-secret-token" },
      });
      expect(rightAuth.status).toBe(200);
      const rightBody = await rightAuth.json();
      expect(rightBody.ok).toBe(true);
      expect(rightBody.done).toBe(true);
    } finally {
      (ENV as any).cronSecret = prev;
      vi.spyOn(runCycleModule, "runOfficialPriceCycle").mockImplementation(origRun);
    }
  });
});

describe("5. officialPriceAdmin router 권한 및 kind 필터링", () => {
  const callerManager = appRouter.createCaller({
    user: { id: "mgr", openId: "mgr", role: "manager" } as any,
    req: {} as any,
    res: {} as any,
  });

  it("manager 권한은 officialPriceAdmin 접근 거부 (FORBIDDEN)", async () => {
    await expect(callerManager.officialPriceAdmin.pending()).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
    await expect(callerManager.officialPriceAdmin.applyItems({ dryRun: true })).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
    await expect(callerManager.officialPriceAdmin.dismiss({ productId: "p1" })).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("apply 라우터는 kind changed 및 new 만 applyOfficialItems로 넘긴다", async () => {
    const callerPres = appRouter.createCaller({
      user: { id: "pres", openId: "pres", role: "president" } as any,
      req: {} as any,
      res: {} as any,
    });

    const mockItems = [
      { productId: "p1", kind: "changed", key: "general:72:visit", ours: 50000, official: 52000, baseVersion: 1 },
      { productId: "p1", kind: "new", key: "general:72:self", ours: null, official: 40000, baseVersion: 1 },
      { productId: "p1", kind: "conflict", key: "general:36:visit", ours: 40000, official: null, baseVersion: 1 },
      { productId: "p1", kind: "unknown_care", key: "general:72:unknown", ours: 40000, official: 45000, baseVersion: 1 },
      { productId: "p1", kind: "term_unsupported", key: "general:48:visit", ours: 40000, official: 45000, baseVersion: 1 },
      { productId: "p1", kind: "missing", key: "general:60:visit", ours: 40000, official: null, baseVersion: 1 },
    ];

    const firestoreModule = await import("../_core/firestore.js");
    vi.spyOn(firestoreModule.firestore, "collection").mockImplementation((collName: string) => {
      if (collName === "systemConfigs") {
        return {
          doc: () => ({
            get: async () => ({ exists: true, data: () => ({ items: mockItems }) }),
            set: async () => {},
          }),
        } as any;
      }
      return { doc: () => ({ get: async () => ({ exists: false }) }) } as any;
    });

    const applyMock = vi.mocked(applyOfficialItems);
    applyMock.mockClear();
    applyMock.mockResolvedValue({ p1: { status: "applied" } } as any);

    await callerPres.officialPriceAdmin.applyItems({ dryRun: true });

    expect(applyMock).toHaveBeenCalledTimes(1);
    const passedItems = applyMock.mock.calls[0][0];
    expect(passedItems).toHaveLength(2);
    expect(passedItems.every((it: any) => it.kind === "changed" || it.kind === "new")).toBe(true);
  });
});
