import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import http from "node:http";

let mockLeads: any[] = [];
let savedStats: any = null;

const makePagedQuery = (items: any[], startIdx = 0, limitN = 500) => ({
  startAfter: (doc: any) => {
    const idx = doc ? items.findIndex((d) => d.id === doc.id) + 1 : 0;
    return makePagedQuery(items, idx, limitN);
  },
  get: async () => {
    const slice = items.slice(startIdx, startIdx + limitN);
    return {
      empty: slice.length === 0,
      docs: slice.map((d) => ({ id: d.id, data: () => d })),
    };
  },
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => {
      if (name === "consultationRequests") {
        const q: any = {
          where: () => q,
          orderBy: () => q,
          limit: (n: number) => makePagedQuery(mockLeads, 0, n),
        };
        return q;
      }
      if (name === "products") {
        return {
          limit: () => ({
            get: async () => ({
              size: 10,
              docs: Array.from({ length: 8 }, () => ({ data: () => ({ visible: true }) })),
            }),
          }),
        };
      }
      if (name === "dailyStats") {
        return {
          doc: (id: string) => ({
            set: async (data: any) => { savedStats = data; },
            get: async () => ({ exists: !!savedStats, data: () => savedStats }),
          }),
        };
      }
      return { limit: () => ({ get: async () => ({ docs: [] }) }) };
    },
  },
}));

vi.mock("./db/dailyVisitors.js", () => ({
  countDailyVisitors: vi.fn().mockResolvedValue({
    visitors: 10,
    capped: false,
    source: "rest",
    status: "ok",
  }),
  classifyVisitorError: vi.fn(),
}));

import { createApp } from "./_core/app.js";
import { runDailyAggregation, formatKstDate, getDailyStats } from "./db/dailyAggregation.js";
import { ENV } from "./_core/env.js";

describe("Daily Aggregation Engine & Cron Route (DEF1)", () => {
  const cronSecret = ENV.cronSecret || "local_cron_secret_32_characters_long_for_tests";
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    const { app } = createApp({
      env: { ...process.env, NODE_ENV: "test" },
    });
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, () => resolve());
    });
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  beforeEach(() => {
    mockLeads = [];
    savedStats = null;
  });

  it("1. formatKstDate는 YYYY-MM-DD 형식 반환", () => {
    const kst = formatKstDate(new Date("2026-09-05T00:00:00Z"));
    expect(kst).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("2. DEF1: 501건 이상 대용량 일일 리드도 절단 없이 전수 집계 (페이지네이션)", async () => {
    // 550건 생성: 500건 초과 검증
    mockLeads = Array.from({ length: 550 }, (_, i) => ({
      id: `lead-${i}`,
      leadStage: i < 50 ? "contract-sent" : "new",
      branchId: "b-main",
    }));

    const result = await runDailyAggregation("2026-10-21");
    expect(result.totalLeads).toBe(550);
    expect(result.wonLeads).toBe(50);
    expect(result.newLeads).toBe(500);
    expect(result.leadsByBranch["b-main"]).toBe(550);
  });

  it("3. DEF1: contract-sent·install-scheduled·installed·submitted-to-hq 단계도 wonLeads로 집계", async () => {
    mockLeads = [
      { id: "l1", leadStage: "won" },
      { id: "l2", leadStage: "contract_ready" },
      { id: "l3", leadStage: "submitted-to-hq" },
      { id: "l4", leadStage: "hq-review" },
      { id: "l5", leadStage: "contract-sent" },
      { id: "l6", leadStage: "install-scheduled" },
      { id: "l7", leadStage: "installed" },
      { id: "l8", leadStage: "consulting" },
      { id: "l9", leadStage: "lost" },
    ];

    const result = await runDailyAggregation("2026-10-21");
    expect(result.totalLeads).toBe(9);
    expect(result.wonLeads).toBe(7); // 7대 계약 단계 전부 집계
    expect(result.newLeads).toBe(0);
  });

  it("4. /api/cron/aggregate-daily 토큰 누락 시 401 차단", async () => {
    const res = await fetch(`${baseUrl}/api/cron/aggregate-daily`);
    expect(res.status).toBe(401);
    const body: any = await res.json();
    expect(body.error).toBe("UNAUTHORIZED");
  });

  it("5. /api/cron/aggregate-daily 유효한 Bearer 토큰으로 호출 시 정상 응답", async () => {
    mockLeads = [
      { id: "c1", leadStage: "new", branchId: "gangnam" },
      { id: "c2", leadStage: "contract-sent", branchId: "gangnam" },
    ];

    const res = await fetch(`${baseUrl}/api/cron/aggregate-daily`, {
      headers: { Authorization: `Bearer ${cronSecret}` },
    });
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.ok).toBe(true);
    expect(body.result).toBeDefined();
    expect(body.result.totalLeads).toBe(2);
    expect(body.result.wonLeads).toBe(1);
  });
});
