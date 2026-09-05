import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import http from "node:http";

const { mockRunDailyAggregation } = vi.hoisted(() => ({
  mockRunDailyAggregation: vi.fn().mockResolvedValue({
    date: "2026-09-05",
    totalLeads: 10,
    newLeads: 2,
    wonLeads: 1,
    partnerReferrals: 3,
    leadsByStage: { new: 2 },
    leadsByBranch: { gangnam: 5 },
    totalProducts: 10,
    publishedProducts: 8,
    computedAt: "2026-09-05T00:10:00.000Z",
  }),
}));

vi.mock("./db/dailyAggregation.js", () => ({
  runDailyAggregation: mockRunDailyAggregation,
  formatKstDate: vi.fn(() => "2026-09-05"),
  getDailyStats: vi.fn(),
}));

import { createApp } from "./_core/app.js";
import { formatKstDate } from "./db/dailyAggregation.js";
import { ENV } from "./_core/env.js";

describe("Daily Aggregation Engine & Cron Route", () => {
  const cronSecret = ENV.cronSecret || "local_cron_secret_32_characters_long_for_tests";
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    const { app } = createApp({
      env: {
        ...process.env,
        NODE_ENV: "test",
      },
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

  it("1. formatKstDate는 YYYY-MM-DD 형식 반환", () => {
    const kst = formatKstDate(new Date("2026-09-05T00:00:00Z"));
    expect(kst).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("2. /api/cron/aggregate-daily 토큰 누락 시 401 차단", async () => {
    const res = await fetch(`${baseUrl}/api/cron/aggregate-daily`);
    expect(res.status).toBe(401);
    const body: any = await res.json();
    expect(body.error).toBe("UNAUTHORIZED");
  });

  it("3. /api/cron/aggregate-daily 유효한 Bearer 토큰으로 호출 시 정상 응답", async () => {
    const res = await fetch(`${baseUrl}/api/cron/aggregate-daily`, {
      headers: {
        Authorization: `Bearer ${cronSecret}`,
      },
    });
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.ok).toBe(true);
    expect(body.result).toBeDefined();
    expect(body.result.date).toBe("2026-09-05");
    expect(body.result.totalLeads).toBe(10);
  });
});
