import { describe, it, expect, vi, afterAll, beforeEach } from "vitest";
import express from "express";
import http from "http";
import type { AddressInfo } from "net";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const mockRetentionPurge = vi.fn();
const mockPurgeAuditLogs = vi.fn();
const mockRunPublications = vi.fn();
const mockCleanupEnvelopes = vi.fn();
const mockRetrySync = vi.fn();
const mockDailyAggregation = vi.fn();
const mockExpireAgentPending = vi.fn();

vi.mock("./db/retention.js", () => ({
  runLeadRetentionPurge: () => mockRetentionPurge(),
  purgeAuditLogs: () => mockPurgeAuditLogs(),
}));

vi.mock("./_core/scheduledTick.js", () => ({
  runDuePublications: () => mockRunPublications(),
}));

vi.mock("./db/sensitiveEnvelopes.js", () => ({
  cleanupStaleSensitiveEnvelopes: () => mockCleanupEnvelopes(),
}));

vi.mock("./db/syncFailures.js", () => ({
  retrySyncFailures: (limit: number) => mockRetrySync(limit),
}));

vi.mock("./db/dailyAggregation.js", () => ({
  runDailyAggregation: (d?: string) => mockDailyAggregation(d),
}));

vi.mock("./db/agentIntake.js", () => ({
  expireUnconfirmedAgentIntakes: () => mockExpireAgentPending(),
}));

vi.mock("./_core/env.js", () => ({
  ENV: {
    cronSecret: "test-cron-secret-12345678",
  },
}));

import { registerCronRoutes } from "./_core/cronRoutes.js";

describe("cronRoutes and vercelConfig tests", () => {
  let server: http.Server | null = null;
  const app = express();
  app.use(express.json());
  registerCronRoutes(app);

  beforeEach(() => {
    vi.clearAllMocks();
    mockRetentionPurge.mockResolvedValue({ processedCount: 2, cutoffDate: new Date() });
    mockCleanupEnvelopes.mockResolvedValue(3);
    mockPurgeAuditLogs.mockResolvedValue(5);
    mockExpireAgentPending.mockResolvedValue({ expiredCount: 4 });
    mockDailyAggregation.mockResolvedValue({ date: "2026-09-05", aggregatedCount: 5 });
    mockRunPublications.mockResolvedValue({ processed: ["p1"], failed: [] });
    mockRetrySync.mockResolvedValue({ retried: 1, succeeded: 1, failed: 0 });
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
      server = null;
    }
  });

  async function getPort(): Promise<number> {
    if (!server) {
      server = http.createServer(app);
      await new Promise<void>((resolve) => server!.listen(0, resolve));
    }
    return (server.address() as AddressInfo).port;
  }

  it("1. Bearer 없음 401", async () => {
    const port = await getPort();
    const res = await fetch(`http://127.0.0.1:${port}/api/cron/nightly`, { method: "POST" });
    expect(res.status).toBe(401);
    const body = await res.json() as any;
    expect(body.error).toBe("UNAUTHORIZED");
  });

  it("2. Bearer 틀림 401", async () => {
    const port = await getPort();
    const res = await fetch(`http://127.0.0.1:${port}/api/cron/nightly`, {
      method: "POST",
      headers: { authorization: "Bearer wrong-secret" },
    });
    expect(res.status).toBe(401);
    const body = await res.json() as any;
    expect(body.error).toBe("UNAUTHORIZED");
  });

  it("3. nightly 7단계 순서 및 결과 배열 정상 반환 (purge-audit-logs 포함)", async () => {
    const port = await getPort();
    const res = await fetch(`http://127.0.0.1:${port}/api/cron/nightly`, {
      method: "POST",
      headers: { authorization: "Bearer test-cron-secret-12345678" },
    });
    expect(res.status).toBe(200);
    const body = await res.json() as any;
    expect(body.ok).toBe(true);
    expect(Array.isArray(body.steps)).toBe(true);
    expect(body.steps).toHaveLength(7);

    const stepNames = body.steps.map((s: any) => s.step);
    expect(stepNames).toEqual([
      "retention-purge",
      "purge-envelopes",
      "purge-audit-logs",
      "expire-agent-pending",
      "aggregate-daily",
      "run-publications",
      "retry-sync",
    ]);

    expect(body.steps.every((s: any) => s.ok === true)).toBe(true);
    expect(body.steps[0].count).toBe(2);
    expect(body.steps[1].count).toBe(3);
    expect(body.steps[2].count).toBe(5);
    expect(body.steps[3].count).toBe(4);
    expect(mockExpireAgentPending).toHaveBeenCalledTimes(1);
    expect(mockDailyAggregation).toHaveBeenCalledTimes(1);
  });

  it("4. 한 단계 throw 시에도 다음 단계 계속 실행 (resilience)", async () => {
    mockCleanupEnvelopes.mockRejectedValueOnce(new Error("Database timeout"));

    const port = await getPort();
    const res = await fetch(`http://127.0.0.1:${port}/api/cron/nightly`, {
      method: "POST",
      headers: { authorization: "Bearer test-cron-secret-12345678" },
    });
    expect(res.status).toBe(200);
    const body = await res.json() as any;
    expect(body.ok).toBe(true);
    expect(body.steps).toHaveLength(7);

    const purgeStep = body.steps.find((s: any) => s.step === "purge-envelopes");
    expect(purgeStep?.ok).toBe(false);

    const pubStep = body.steps.find((s: any) => s.step === "run-publications");
    expect(pubStep?.ok).toBe(true);
    expect(mockRunPublications).toHaveBeenCalledTimes(1);
  });

  it("5. vercel.json에 crons 키가 완전히 제거되어 있어야 한다 (정적 가드)", () => {
    const vercelPath = path.resolve(__dirname, "../vercel.json");
    const raw = fs.readFileSync(vercelPath, "utf8");
    const json = JSON.parse(raw);
    expect(json.crons).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(json, "crons")).toBe(false);
  });

  it("6. /api/cron/purge-audit-logs 개별 실행 성공", async () => {
    const port = await getPort();
    const res = await fetch(`http://127.0.0.1:${port}/api/cron/purge-audit-logs`, {
      method: "POST",
      headers: { authorization: "Bearer test-cron-secret-12345678" },
    });
    expect(res.status).toBe(200);
    const body = await res.json() as any;
    expect(body.ok).toBe(true);
    expect(body.deletedCount).toBe(5);
  });
});
