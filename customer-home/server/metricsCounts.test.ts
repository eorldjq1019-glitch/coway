import { describe, it, expect, vi, beforeEach } from "vitest";
import { clearMetricsCache, getOpsLiveMetrics } from "./db/metrics.js";
import { captureServerError } from "./_core/monitoring.js";
import type { BranchScope } from "../shared/branchScope.js";

let redisStore: Record<string, string> = {};
let countCallLog: Array<{ col: string; wheres: any[][]; isCount: boolean }> = [];
let countFailures: { totalToday?: boolean; inProgress?: boolean } = {};

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

vi.mock("./_core/env.js", () => ({
  ENV: {
    upstashRedisRestUrl: "https://mock-redis.upstash.io",
    upstashRedisRestToken: "mock-token",
  },
}));

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(key: string) {
      return redisStore[key] ? JSON.parse(redisStore[key]) : null;
    }
    async set(key: string, val: string) {
      redisStore[key] = val;
      return "OK";
    }
  },
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      const wheres: any[][] = [];
      const q: any = {
        where: vi.fn((field: string, op: string, val: any) => {
          wheres.push([field, op, val]);
          return q;
        }),
        orderBy: vi.fn(() => q),
        limit: vi.fn(() => q),
        get: vi.fn(async () => {
          if (colName === "consultationRequests") {
            // 표본 5건 (sample)
            return {
              docs: [
                { data: () => ({ leadStage: "new", createdAt: new Date() }) },
                { data: () => ({ leadStage: "consulting", createdAt: new Date() }) },
              ],
            };
          }
          return { docs: [] };
        }),
        count: vi.fn(() => {
          return {
            get: vi.fn(async () => {
              countCallLog.push({ col: colName, wheres: [...wheres], isCount: true });
              const isTodayCount = wheres.some(([f]) => f === "createdAt");
              const isStageCount = wheres.some(([f]) => f === "leadStage");

              if (isTodayCount && countFailures.totalToday) {
                throw new Error("totalToday count failed");
              }
              if (isStageCount && countFailures.inProgress) {
                throw new Error("inProgress count failed");
              }

              if (isTodayCount) {
                // 오늘 신규 450건 목 (청크당 225 또는 단일 450)
                const hasBranch = wheres.some(([f]) => f === "branchId");
                return { data: () => ({ count: hasBranch ? 225 : 450 }) };
              }
              if (isStageCount) {
                return { data: () => ({ count: 15 }) };
              }
              return { data: () => ({ count: 0 }) };
            }),
          };
        }),
      };
      return q;
    }),
  },
}));

describe("PL-B2b-2: 대시보드 지표 실시간 count 쿼리 및 독립 폴백", () => {
  beforeEach(() => {
    clearMetricsCache();
    vi.clearAllMocks();
    redisStore = {};
    countCallLog = [];
    countFailures = {};
  });

  it("1. 오늘 신규 450건 목에서 totalToday 450이 반영된다 (표본 2건 대신 count 450)", async () => {
    const res = await getOpsLiveMetrics(true, { kind: "all" });
    expect(res.totalToday).toBe(450);
    expect(res.countIncludesHidden).toBe(true);
  });

  it("2. 지점 12개(청크 2개) 스코프 시 totalToday count 쿼리가 2회 실행되어 합산된다", async () => {
    const branchIds = Array.from({ length: 12 }, (_, i) => `b-${i + 1}`);
    const scope: BranchScope = { kind: "only", ids: branchIds };
    const res = await getOpsLiveMetrics(true, scope);

    const totalCalls = countCallLog.filter((c) => c.wheres.some(([f]) => f === "createdAt"));
    expect(totalCalls.length).toBe(2);
    expect(res.totalToday).toBe(450); // 225 + 225
  });

  it("3. 지점 스코프 시 inProgress는 stage별 × 청크별 쿼리로 합산된다", async () => {
    const scope: BranchScope = { kind: "only", ids: ["b-1", "b-2"] };
    const res = await getOpsLiveMetrics(true, scope);

    const inProgressCalls = countCallLog.filter((c) => c.wheres.some(([f]) => f === "leadStage"));
    // 2 stages (consulting, installation_review) × 1 chunk = 2 calls
    expect(inProgressCalls.length).toBe(2);
    expect(res.inProgress).toBe(30); // 15 + 15
  });

  it("4. totalToday count만 실패 시: 표본값 폴백, inProgress는 count 유지, captureServerError 1회, countIncludesHidden: true", async () => {
    countFailures = { totalToday: true };
    const res = await getOpsLiveMetrics(true, { kind: "all" });

    // totalToday는 표본값 (computeMetricsFromDocs: 2)
    expect(res.totalToday).toBe(2);
    // inProgress는 count 성공 (15)
    expect(res.inProgress).toBe(15);
    expect(captureServerError).toHaveBeenCalledTimes(1);
    expect(captureServerError).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ stage: "metricsCounts" })
    );
    expect(res.countIncludesHidden).toBe(true);
  });

  it("5. 둘 다 실패 시: 둘 다 표본값 폴백, captureServerError 2회, countIncludesHidden: false", async () => {
    countFailures = { totalToday: true, inProgress: true };
    const res = await getOpsLiveMetrics(true, { kind: "all" });

    expect(res.totalToday).toBe(2);
    expect(res.inProgress).toBe(1);
    expect(captureServerError).toHaveBeenCalledTimes(2);
    expect(res.countIncludesHidden).toBe(false);
  });

  it("6. Redis 적중 시 count 쿼리는 0회 실행된다", async () => {
    redisStore["metrics:live:all"] = JSON.stringify({
      todayNewLeads: 5,
      inProgress: 10,
      goldenTimeViolations: 0,
      onDutyAgents: 2,
      completionRate: 50,
      todayAssigned: 3,
      totalToday: 100,
      callbackDueToday: 0,
      avgResponseTimeMinutes: null,
      cachedAt: new Date().toISOString(),
      countIncludesHidden: true,
    });

    const res = await getOpsLiveMetrics(false, { kind: "all" });
    expect(res.totalToday).toBe(100);
    expect(countCallLog.length).toBe(0);
  });
});
