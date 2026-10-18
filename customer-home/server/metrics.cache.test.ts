import { describe, it, expect, vi, beforeEach } from "vitest";

const mockFirestoreCalls: { collection: string; wheres: any[][]; limits: number[] }[] = [];
let redisStore: Record<string, string> = {};
let redisShouldThrow = false;
let redisSetCalls: { key: string; val: string; opts: any }[] = [];

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(key: string) {
      if (redisShouldThrow) throw new Error("Redis connection failure");
      return redisStore[key] ?? null;
    }
    async set(key: string, val: string, opts: any) {
      if (redisShouldThrow) throw new Error("Redis write failure");
      redisSetCalls.push({ key, val, opts });
      redisStore[key] = val;
      return "OK";
    }
  },
}));

vi.mock("./_core/env.js", () => ({
  ENV: {
    upstashRedisRestUrl: "https://mock-redis.upstash.io",
    upstashRedisRestToken: "mock-token",
  },
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      const rec = { collection: colName, wheres: [] as any[][], limits: [] as number[] };
      mockFirestoreCalls.push(rec);

      const q: any = {
        where: vi.fn((field: string, op: string, val: any) => {
          rec.wheres.push([field, op, val]);
          return q;
        }),
        orderBy: vi.fn(() => q),
        limit: vi.fn((n: number) => {
          rec.limits.push(n);
          return q;
        }),
        get: vi.fn(async () => {
          return { docs: [] };
        }),
      };
      return q;
    }),
  },
}));

vi.mock("./_core/monitoring.js", () => ({ captureServerError: vi.fn() }));

import { getOpsLiveMetrics, clearMetricsCache } from "./db/metrics.js";
import { ymdKst } from "../shared/kst.js";

describe("TRF2: getOpsLiveMetrics — Redis 공유 캐시(60초) 및 오늘(KST) 근태 쿼리", () => {
  beforeEach(() => {
    clearMetricsCache();
    vi.clearAllMocks();
    mockFirestoreCalls.length = 0;
    redisStore = {};
    redisShouldThrow = false;
    redisSetCalls = [];
  });

  it("1. Redis 적중 시 Firestore 0 읽기로 캐시된 지표를 즉시 반환한다", async () => {
    const cachedData = {
      todayNewLeads: 7,
      inProgress: 3,
      goldenTimeViolations: 0,
      onDutyAgents: 4,
      completionRate: 80,
      todayAssigned: 5,
      totalToday: 10,
      callbackDueToday: 2,
      avgResponseTimeMinutes: 12,
      cachedAt: "2026-10-18T10:00:00.000Z",
    };
    redisStore["metrics:live:all"] = JSON.stringify(cachedData);

    const res = await getOpsLiveMetrics(false, { kind: "all" });

    expect(res.todayNewLeads).toBe(7);
    expect(res.onDutyAgents).toBe(4);
    // Firestore 컬렉션 조회 0회
    expect(mockFirestoreCalls.length).toBe(0);
  });

  it("2. Redis 미적중 또는 장애 시 Firestore로 계산하고 Redis에 60초 TTL로 캐싱한다", async () => {
    const res = await getOpsLiveMetrics(false, { kind: "all" });

    expect(res).toBeDefined();
    // Firestore에서 리드 및 근태 조회 발생
    expect(mockFirestoreCalls.length).toBe(2);
    expect(mockFirestoreCalls.some((c) => c.collection === "consultationRequests")).toBe(true);
    expect(mockFirestoreCalls.some((c) => c.collection === "agentAttendances")).toBe(true);

    // Redis에 60초 TTL로 저장되었는지 확인
    expect(redisSetCalls.length).toBe(1);
    expect(redisSetCalls[0].key).toBe("metrics:live:all");
    expect(redisSetCalls[0].opts).toEqual({ ex: 60 });
  });

  it("3. Redis 장애(throw) 발생 시에도 예외 없이 Firestore 계산값으로 정상 폴백한다", async () => {
    redisShouldThrow = true;

    const res = await getOpsLiveMetrics(false, { kind: "all" });

    expect(res).toBeDefined();
    expect(mockFirestoreCalls.length).toBe(2);
  });

  it("4. 근태(agentAttendances) 조회 시 오늘(KST) 날짜 조건(date == todayStr)으로만 쿼리한다", async () => {
    const todayStr = ymdKst(new Date());

    // 1) 전체 관제 범위
    await getOpsLiveMetrics(true, { kind: "all" });
    const attCallAll = mockFirestoreCalls.find((c) => c.collection === "agentAttendances");
    expect(attCallAll).toBeDefined();
    expect(attCallAll?.wheres).toContainEqual(["date", "==", todayStr]);

    mockFirestoreCalls.length = 0;

    // 2) 특정 지점 범위
    await getOpsLiveMetrics(true, { kind: "only", ids: ["gangnam"] });
    const attCallBranch = mockFirestoreCalls.find((c) => c.collection === "agentAttendances");
    expect(attCallBranch).toBeDefined();
    expect(attCallBranch?.wheres).toContainEqual(["branchId", "in", ["gangnam"]]);
    expect(attCallBranch?.wheres).toContainEqual(["date", "==", todayStr]);
  });
});
