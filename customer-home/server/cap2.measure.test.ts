import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import http from "node:http";
import type { AddressInfo } from "node:net";

// 1. Mocks
const mockServerErrors: Array<{ error: unknown; context?: Record<string, unknown> }> = [];
const mockDailyStatsDocs = new Map<string, any>();
const mockRunDailyAggregationCalls: Array<string | undefined> = [];

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: vi.fn(async (err: unknown, ctx?: Record<string, unknown>) => {
    mockServerErrors.push({ error: err, context: ctx });
  }),
}));

const makeQuery = (): any => ({
  where: vi.fn(() => makeQuery()),
  orderBy: vi.fn(() => makeQuery()),
  limit: vi.fn(() => makeQuery()),
  startAfter: vi.fn(() => makeQuery()),
  get: vi.fn(async () => ({ docs: [], size: 0 })),
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((col: string) => ({
      ...makeQuery(),
      doc: vi.fn((id: string) => ({
        get: vi.fn(async () => {
          const val = mockDailyStatsDocs.get(`${col}/${id}`);
          return { exists: Boolean(val), data: () => val };
        }),
        set: vi.fn(async (val: any) => {
          mockDailyStatsDocs.set(`${col}/${id}`, val);
        }),
        update: vi.fn(async (val: any) => {
          const prev = mockDailyStatsDocs.get(`${col}/${id}`) || {};
          mockDailyStatsDocs.set(`${col}/${id}`, { ...prev, ...val });
        }),
      })),
    })),
    runTransaction: vi.fn(async (cb: any) => cb({
      get: vi.fn(async () => ({ exists: false, data: () => ({}) })),
      update: vi.fn(),
      set: vi.fn(),
    })),
  },
}));

let mockSupabaseDbUrl = "";
vi.mock("./_core/env.js", () => ({
  ENV: {
    get supabaseDbUrl() { return mockSupabaseDbUrl; },
    supabaseUrl: "https://mock.supabase.co",
    supabaseServiceRoleKey: "mock-service-role-key",
    cronSecret: "test-cron-secret",
    isTest: true,
  },
  isTest: () => true,
}));

let mockWithReadImpl: ((cb: (client: any) => Promise<any>) => Promise<any>) | null = null;
let mockGetPoolCalled = 0;

vi.mock("./_core/db/index.js", () => ({
  getPool: vi.fn(() => {
    mockGetPoolCalled++;
    return {
      query: vi.fn(),
      connect: vi.fn(),
    };
  }),
  withRead: vi.fn(async (cb: (client: any) => Promise<any>) => {
    if (mockWithReadImpl) {
      return mockWithReadImpl(cb);
    }
    return cb({
      query: vi.fn(async () => ({ rows: [{ size_bytes: 1024, active: 5, max_conn: 100 }] })),
    });
  }),
}));

import {
  collectSupabaseMetrics,
  classifyDbError,
  DEFAULT_CAPACITY_LIMITS,
} from "./capacity/capacityMetrics.js";
import { classifyVisitorError } from "./db/dailyVisitors.js";
import { runDailyAggregation } from "./db/dailyAggregation.js";
import * as dailyVisitorsMod from "./db/dailyVisitors.js";
import { runCapacityCheck } from "./capacity/capacityAlerts.js";
import { registerCronRoutes } from "./_core/cronRoutes.js";
import { ymdKst, startOfDayKst } from "../shared/kst.js";
import { getUnknownReason } from "../client/src/lib/capacityPanelTexts.js";

describe("CAP2 Measure & Aggregation Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockServerErrors.length = 0;
    mockDailyStatsDocs.clear();
    mockRunDailyAggregationCalls.length = 0;
    mockSupabaseDbUrl = "";
    mockWithReadImpl = null;
    mockGetPoolCalled = 0;
  });

  describe("1. env 없음 → reason env_missing & SQL 시도 0회", () => {
    it("SUPABASE_DB_URL 미설정 시 reason='env_missing', status='unknown', SQL query 시도 0회", async () => {
      mockSupabaseDbUrl = "";
      const res = await collectSupabaseMetrics(DEFAULT_CAPACITY_LIMITS, "2026-10-20T00:00:00.000Z");

      expect(res.dbSize.status).toBe("unknown");
      expect(res.dbSize.metadata?.reason).toBe("env_missing");
      expect(res.connections.status).toBe("unknown");
      expect(res.connections.metadata?.reason).toBe("env_missing");

      // SQL 풀/연결 시도 0회
      expect(mockGetPoolCalled).toBe(0);
    });
  });

  describe("2. SQL 예외 분류 (타임아웃·인증·TLS·env_missing)", () => {
    it("classifyDbError 가 타임아웃, 인증, TLS, env_missing 을 올바르게 분류", () => {
      // 타임아웃
      expect(classifyDbError(new Error("Query read timeout"))).toBe("timeout");
      expect(classifyDbError(new Error("connect ETIMEDOUT 127.0.0.1:5432"))).toBe("timeout");
      expect(classifyDbError({ code: "57014", message: "canceling statement due to statement timeout" })).toBe("timeout");

      // 인증
      expect(classifyDbError(new Error("password authentication failed for user postgres"))).toBe("auth");
      expect(classifyDbError({ code: "28P01", message: "invalid_password" })).toBe("auth");
      expect(classifyDbError({ code: "28000", message: "invalid_authorization_specification" })).toBe("auth");

      // TLS
      expect(classifyDbError(new Error("self-signed certificate in certificate chain"))).toBe("tls");
      expect(classifyDbError(new Error("SSL connection has been closed unexpectedly"))).toBe("tls");

      // env_missing
      expect(classifyDbError(new Error("UNAVAILABLE: SUPABASE_DB_URL is not set"))).toBe("env_missing");
      expect(classifyDbError({ code: "db_err_unavailable", message: "unavailable" })).toBe("env_missing");

      // unknown fallback
      expect(classifyDbError(new Error("syntax error at or near SELECT"))).toBe("unknown");
      expect(classifyDbError(null)).toBe("unknown");
    });

    it("classifyVisitorError 도 동일 분류 체계를 준수", () => {
      expect(classifyVisitorError(new Error("fetch timed out"))).toBe("timeout");
      expect(classifyVisitorError({ name: "TimeoutError", message: "timeout" })).toBe("timeout");
      expect(classifyVisitorError(new Error("HTTP 401 Unauthorized"))).toBe("auth");
      expect(classifyVisitorError(new Error("HTTP 403 Forbidden"))).toBe("auth");
      expect(classifyVisitorError(new Error("certificate error"))).toBe("tls");
      expect(classifyVisitorError(new Error("SUPABASE_DB_URL is not set"))).toBe("env_missing");
      expect(classifyVisitorError(new Error("random network glitch"))).toBe("unknown");
    });

    it("SQL 타임아웃 예외 시 reason='timeout' 으로 수집", async () => {
      mockSupabaseDbUrl = "postgresql://mock-db";
      mockWithReadImpl = async () => {
        throw new Error("Query read timeout after 8000ms");
      };

      const res = await collectSupabaseMetrics(DEFAULT_CAPACITY_LIMITS, "2026-10-20T00:00:00.000Z");
      expect(res.dbSize.status).toBe("unknown");
      expect(res.dbSize.metadata?.reason).toBe("timeout");
      expect(res.connections.status).toBe("unknown");
      expect(res.connections.metadata?.reason).toBe("timeout");
    });

    it("SQL 인증 예외 시 reason='auth' 로 수집", async () => {
      mockSupabaseDbUrl = "postgresql://mock-db";
      mockWithReadImpl = async () => {
        throw new Error("password authentication failed for user postgres");
      };

      const res = await collectSupabaseMetrics(DEFAULT_CAPACITY_LIMITS, "2026-10-20T00:00:00.000Z");
      expect(res.dbSize.status).toBe("unknown");
      expect(res.dbSize.metadata?.reason).toBe("auth");
    });
  });

  describe("3. 비밀값이 metadata 및 captureServerError 인자에 없음", () => {
    it("DB 예외에 민감 접속 주소·비밀번호가 있어도 metadata와 captureServerError에 원문 비밀값 누출 없음", async () => {
      mockSupabaseDbUrl = "postgresql://postgres:SUPER_SECRET_DB_PASS_XYZ@db.example.supabase.co:5432/postgres";
      mockWithReadImpl = async () => {
        throw new Error("connect ECONNREFUSED postgresql://postgres:SUPER_SECRET_DB_PASS_XYZ@db.example.supabase.co:5432/postgres");
      };

      const res = await collectSupabaseMetrics(DEFAULT_CAPACITY_LIMITS, "2026-10-20T00:00:00.000Z");
      const metaStr = JSON.stringify(res.dbSize.metadata);

      // metadata 비밀값 검증
      expect(metaStr).not.toContain("SUPER_SECRET_DB_PASS_XYZ");
      expect(metaStr).not.toContain("db.example.supabase.co");
      expect(metaStr).not.toContain("postgresql://");

      // captureServerError 인자 비밀값 검증
      expect(mockServerErrors.length).toBeGreaterThan(0);
      for (const errLog of mockServerErrors) {
        const serialized = JSON.stringify(errLog);
        expect(serialized).not.toContain("SUPER_SECRET_DB_PASS_XYZ");
        expect(serialized).not.toContain("db.example.supabase.co");
        expect(serialized).not.toContain("postgresql://");
      }
    });

    it("방문자 집계 실패 시 dailyStats 문서와 captureServerError에 민감 URL/Key 누출 없음", async () => {
      vi.spyOn(dailyVisitorsMod, "countDailyVisitors").mockRejectedValueOnce(
        new Error("REST fetch failed: https://secret-proj.supabase.co/rest/v1?apikey=SECRET_SERVICE_KEY_12345")
      );

      const stats = await runDailyAggregation("2026-10-20");
      expect(stats.visitorsStatus).toBe("error");
      expect(stats.visitorsError).toBeDefined();

      const docVal = mockDailyStatsDocs.get("dailyStats/2026-10-20");
      const docStr = JSON.stringify(docVal);
      expect(docStr).not.toContain("SECRET_SERVICE_KEY_12345");
      expect(docStr).not.toContain("secret-proj.supabase.co");

      // captureServerError 확인
      const captured = mockServerErrors.find((e) => (e.context as any)?.stage === "dailyAggregation.visitors");
      expect(captured).toBeDefined();
      const capturedStr = JSON.stringify(captured);
      expect(capturedStr).not.toContain("SECRET_SERVICE_KEY_12345");
      expect(capturedStr).not.toContain("secret-proj.supabase.co");
    });
  });

  describe("4. nightly 가 어제·오늘 두 번 runDailyAggregation 호출 (어제 먼저)", () => {
    it("nightly 실행 시 어제 KST와 오늘 순서대로 2회 집계 호출", async () => {
      const app = express();
      app.use(express.json());
      registerCronRoutes(app);

      const server = http.createServer(app);
      await new Promise<void>((resolve) => server.listen(0, resolve));
      const port = (server.address() as AddressInfo).port;

      // capacity-check 단계에서 일어나는 추가 backfill 호출 분리
      const backfillSpy = vi.spyOn(dailyVisitorsMod, "backfillDailyVisitors").mockResolvedValue([]);

      const dailyAggMod = await import("./db/dailyAggregation.js");
      const aggSpy = vi.spyOn(dailyAggMod, "runDailyAggregation").mockImplementation(async (targetDate?: string) => {
        mockRunDailyAggregationCalls.push(targetDate);
        return {
          date: targetDate || "2026-10-20",
          totalLeads: 0,
          newLeads: 0,
          wonLeads: 0,
          partnerReferrals: 0,
          leadsByStage: {},
          leadsByBranch: {},
          totalProducts: 0,
          publishedProducts: 0,
          computedAt: new Date().toISOString(),
        };
      });

      try {
        const resp = await fetch(`http://127.0.0.1:${port}/api/cron/nightly`, {
          method: "POST",
          headers: { Authorization: "Bearer test-cron-secret" },
        });
        const body: any = await resp.json();
        // aggregate-daily 스텝이 성공했는지 확인
        const aggStep = body?.steps?.find((s: any) => s.step === "aggregate-daily");
        expect(aggStep?.ok).toBe(true);

        const expectedYesterday = ymdKst(new Date(startOfDayKst().getTime() - 86400000));
        expect(mockRunDailyAggregationCalls.length).toBe(2);
        // 1번째 호출: 어제 KST
        expect(mockRunDailyAggregationCalls[0]).toBe(expectedYesterday);
        // 2번째 호출: 오늘 (인자 없음)
        expect(mockRunDailyAggregationCalls[1]).toBeUndefined();
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
        aggSpy.mockRestore();
        backfillSpy.mockRestore();
      }
    });
  });

  describe("5. 보정 폭 7", () => {
    it("runCapacityCheck 가 backfillDailyVisitors 를 maxDays=7 로 호출", async () => {
      const backfillSpy = vi.spyOn(dailyVisitorsMod, "backfillDailyVisitors").mockResolvedValueOnce(["2026-10-01"]);

      await runCapacityCheck(Date.now());

      expect(backfillSpy).toHaveBeenCalledTimes(1);
      expect(backfillSpy).toHaveBeenCalledWith(expect.any(String), 7);
      backfillSpy.mockRestore();
    });
  });

  describe("6. CapacityPanel human-readable reason 및 누락 일자 (전체 개수 + 앞 7개)", () => {
    it("env_missing 사유를 친절한 한국어로 표시", () => {
      const metric: any = { key: "supabase_db_size", status: "unknown", metadata: { reason: "env_missing" } };
      expect(getUnknownReason(metric)).toBe("DB 직접 연결 주소(SUPABASE_DB_URL)가 설정되지 않았어요");
    });

    it("timeout / auth / tls 사유 표기", () => {
      expect(getUnknownReason({ key: "supabase_connections", status: "unknown", metadata: { reason: "timeout" } } as any)).toContain("timeout");
      expect(getUnknownReason({ key: "supabase_db_size", status: "unknown", metadata: { reason: "auth" } } as any)).toContain("auth");
      expect(getUnknownReason({ key: "supabase_db_size", status: "unknown", metadata: { reason: "tls" } } as any)).toContain("TLS");
    });

    it("누락 일자가 7개 초과 시 전체 개수 + 앞 7개 표시", () => {
      const dates = [
        "2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04",
        "2026-10-05", "2026-10-06", "2026-10-07", "2026-10-08",
        "2026-10-09", "2026-10-10",
      ];
      const metric: any = {
        key: "monthly_visitors",
        status: "unknown",
        metadata: { missingOrCappedDates: dates },
      };
      const text = getUnknownReason(metric);
      expect(text).toContain("총 10일");
      expect(text).toContain("2026-10-01");
      expect(text).toContain("2026-10-07");
      expect(text).toContain("외 3일");
    });
  });
});
