import { describe, it, expect, vi, afterAll, beforeEach } from "vitest";
import express from "express";
import http from "http";
import type { AddressInfo } from "net";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const mockRetentionPurge = vi.fn(), mockPurgeAuditLogs = vi.fn(), mockRunPublications = vi.fn();
const mockCleanupEnvelopes = vi.fn(), mockRetrySync = vi.fn(), mockDailyAggregation = vi.fn();
const mockExpireAgentPending = vi.fn(), mockStorageDeleteStale = vi.fn(), mockPurgeClientErrors = vi.fn();
const mockPurgeAnalyticsEvents = vi.fn();
const mockScaleThresholds = vi.fn(), mockResolveFirebaseUser = vi.fn(), mockCreateAuditLog = vi.fn().mockResolvedValue(undefined);
const mockAuthenticateRequest = vi.fn();
const mockCapacityCheck = vi.fn().mockResolvedValue({ ok: true });
const callOrder: string[] = [];
const mockCaptureServerError = vi.fn(async (..._args: any[]) => {
  callOrder.push("captureServerError:start");
  await new Promise((r) => setTimeout(r, 50));
  callOrder.push("captureServerError:end");
});

vi.mock("./_core/monitoring.js", () => ({ captureServerError: (...args: any[]) => mockCaptureServerError(...args) }));
vi.mock("./db/retention.js", () => ({ runLeadRetentionPurge: () => mockRetentionPurge(), purgeAuditLogs: () => mockPurgeAuditLogs() }));
vi.mock("./db/clientErrors.js", () => ({ purgeClientErrors: () => mockPurgeClientErrors() }));
vi.mock("./db/analyticsEvents.js", () => ({ purgeExpiredAnalyticsEvents: () => mockPurgeAnalyticsEvents() }));
vi.mock("./db/scaleThresholds.js", () => ({ runScaleThresholdChecks: (m?: string) => mockScaleThresholds(m) }));
vi.mock("./_core/scheduledTick.js", () => ({ runDuePublications: () => mockRunPublications() }));
vi.mock("./db/sensitiveEnvelopes.js", () => ({ cleanupStaleSensitiveEnvelopes: () => mockCleanupEnvelopes() }));
vi.mock("./db/syncFailures.js", () => ({ retrySyncFailures: (limit: number) => mockRetrySync(limit) }));
vi.mock("./db/dailyAggregation.js", () => ({ runDailyAggregation: (d?: string) => mockDailyAggregation(d) }));
vi.mock("./db/agentIntake.js", () => ({ expireUnconfirmedAgentIntakes: () => mockExpireAgentPending() }));
vi.mock("./capacity/capacityAlerts.js", () => ({ runCapacityCheck: (...args: any[]) => mockCapacityCheck(...args) }));
vi.mock("./_core/firebaseAuth.js", () => ({ resolveFirebaseUser: (req: any) => mockResolveFirebaseUser(req) }));
vi.mock("./_core/sdk.js", () => ({
  sdk: {
    authenticateRequest: (req: any) => mockAuthenticateRequest(req),
  },
}));
vi.mock("./db/admin.users.js", () => ({ createAuditLog: (data: any) => mockCreateAuditLog(data) }));
vi.mock("./storage.js", () => ({ storageDeleteStale: (...args: any[]) => mockStorageDeleteStale(...args), storageDelete: vi.fn(async () => true), storageGetObject: vi.fn(async () => null) }));
const mockHqReportBlobDelete = vi.fn(async () => {});
const mockHqReportBlobQuery = {
  where: vi.fn(() => mockHqReportBlobQuery),
  limit: vi.fn(() => mockHqReportBlobQuery),
  get: vi.fn(async () => ({
    empty: false,
    size: 2,
    docs: [
      { id: "b1", ref: { delete: mockHqReportBlobDelete } },
      { id: "b2", ref: { delete: mockHqReportBlobDelete } },
    ],
  })),
};

process.env.SENSITIVE_ENVELOPE_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

import { encryptSensitiveData } from "./_core/sensitiveEnvelope.js";

const consumedBlobs = new Set<string>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => cb({
      get: async (ref: any) => {
        if (!consumedBlobs.has(ref.id) && ref.id === "test-token-single-use-12345") {
          const enc = encryptSensitiveData(Buffer.from("fake-excel-content").toString("base64"));
          return {
            exists: true,
            id: ref.id,
            data: () => ({
              cipherText: enc.cipherText,
              iv: enc.iv,
              authTag: enc.authTag,
              filename: "test.xlsx",
              expiresAt: { toDate: () => new Date(Date.now() + 600000) },
            }),
          };
        }
        return { exists: false, id: ref.id, data: () => null };
      },
      delete: async (ref: any) => {
        consumedBlobs.add(ref.id);
      },
    })),
    batch: vi.fn(() => ({
      delete: vi.fn((ref: any) => ref?.delete?.()),
      commit: vi.fn(async () => {}),
    })),
    collection: vi.fn(() => ({
      ...mockHqReportBlobQuery,
      doc: vi.fn((docId?: string) => ({
        id: docId || "unknown",
        set: vi.fn(async () => {}),
        get: vi.fn(async () => ({ exists: false })),
        delete: vi.fn(async () => {}),
      })),
    })),
  },
}));
vi.mock("./_core/env.js", () => ({ ENV: { cronSecret: [["test-cron-", "secret-"].join(""), "12345678"].join("") }, isTest: () => true, getProcessEnv: () => process.env }));

import { registerCronRoutes } from "./_core/cronRoutes.js";
import { hqReportTokens } from "./routers/hqReportExport.js";

describe("cronRoutes and vercelConfig tests", () => {
  let server: http.Server | null = null;
  const app = express();
  app.use(express.json());
  app.use((_req, res, next) => {
    const origJson = res.json.bind(res);
    res.json = (body: any) => { callOrder.push("res.json"); return origJson(body); };
    next();
  });
  registerCronRoutes(app);

  beforeEach(() => {
    vi.clearAllMocks();
    mockResolveFirebaseUser.mockReset();
    mockAuthenticateRequest.mockReset();
    mockCreateAuditLog.mockClear();
    mockRetentionPurge.mockResolvedValue({ processedCount: 2, cutoffDate: new Date() });
    mockCleanupEnvelopes.mockResolvedValue(3); mockPurgeAuditLogs.mockResolvedValue(5);
    mockPurgeClientErrors.mockResolvedValue(0); mockPurgeAnalyticsEvents.mockResolvedValue(0); mockExpireAgentPending.mockResolvedValue({ expiredCount: 4 });
    mockDailyAggregation.mockResolvedValue({ date: "2026-09-05", aggregatedCount: 5 });
    mockScaleThresholds.mockResolvedValue({ alertsSent: [] }); mockRunPublications.mockResolvedValue({ processed: ["p1"], failed: [] });
    mockRetrySync.mockResolvedValue({ retried: 1, succeeded: 1, failed: 0 }); mockStorageDeleteStale.mockResolvedValue(2);
    mockCapacityCheck.mockResolvedValue({ ok: true });
    hqReportTokens.clear();
    consumedBlobs.clear();
    callOrder.length = 0;
  });

  afterAll(async () => {
    if (server) { await new Promise<void>((res) => server!.close(() => res())); server = null; }
  });

  async function getPort(): Promise<number> {
    if (!server) { server = http.createServer(app); await new Promise<void>((res) => server!.listen(0, res)); }
    return (server.address() as AddressInfo).port;
  }

  it("1. Bearer 없음 401", async () => {
    const port = await getPort();
    expect((await fetch(`http://127.0.0.1:${port}/api/cron/nightly`, { method: "POST" })).status).toBe(401);
  });

  it("2. Bearer 틀림 401", async () => {
    const port = await getPort();
    expect((await fetch(`http://127.0.0.1:${port}/api/cron/nightly`, {
      method: "POST", headers: { authorization: "Bearer wrong-secret" },
    })).status).toBe(401);
  });

  it("3. nightly 12단계 순서 및 scale-thresholds·capacity-check 포함 확인", async () => {
    mockPurgeAuditLogs.mockResolvedValueOnce({ deleted: 3, archived: 3 });
    const port = await getPort();
    const res = await fetch(`http://127.0.0.1:${port}/api/cron/nightly`, {
      method: "POST", headers: { authorization: "Bearer " + [["test-cron-", "secret-"].join(""), "12345678"].join("") },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.ok).toBe(true);
    expect(body.steps).toHaveLength(12);
    expect(body.steps.map((s: any) => s.step)).toEqual([
      "retention-purge", "purge-envelopes", "purge-audit-logs", "purge-client-errors", "purge-analytics-events", "expire-agent-pending",
      "aggregate-daily", "scale-thresholds", "run-publications", "retry-sync", "purge-hq-reports", "capacity-check",
    ]);
    expect(body.steps.find((s: any) => s.step === "purge-audit-logs")?.count).toBe(3);
    expect(mockStorageDeleteStale).toHaveBeenCalledWith("hq-reports/", 86400000);
    expect(mockHqReportBlobQuery.where).toHaveBeenCalledWith("expiresAt", "<", expect.anything());
  });

  it("4. 한 단계 throw 시에도 다음 단계 계속 실행 (resilience)", async () => {
    mockCleanupEnvelopes.mockRejectedValueOnce(new Error("Database timeout"));
    const port = await getPort();
    const res = await fetch(`http://127.0.0.1:${port}/api/cron/nightly`, {
      method: "POST", headers: { authorization: "Bearer " + [["test-cron-", "secret-"].join(""), "12345678"].join("") },
    });
    expect(res.status).toBe(500);
    const body = (await res.json()) as any;
    expect(body.steps).toHaveLength(12);
    expect(body.steps.find((s: any) => s.step === "purge-envelopes")?.ok).toBe(false);
    expect(body.steps.find((s: any) => s.step === "purge-hq-reports")?.ok).toBe(true);
    expect(body.steps.find((s: any) => s.step === "capacity-check")?.ok).toBe(true);
  });

  it("5. vercel.json에 crons 키가 완전히 제거되어 있어야 한다", () => {
    const raw = fs.readFileSync(path.resolve(__dirname, "../vercel.json"), "utf8");
    expect(JSON.parse(raw).crons).toBeUndefined();
  });

  it("6. /api/cron/purge-audit-logs 개별 실행 성공 및 {deleted: 3} 객체 반환 시 deletedCount 숫자 3 추출", async () => {
    const port = await getPort();
    const res1 = await fetch(`http://127.0.0.1:${port}/api/cron/purge-audit-logs`, { method: "POST", headers: { authorization: "Bearer " + [["test-cron-", "secret-"].join(""), "12345678"].join("") } });
    expect(res1.status).toBe(200);
    expect(((await res1.json()) as any).deletedCount).toBe(5);

    mockPurgeAuditLogs.mockResolvedValueOnce({ deleted: 3, archived: 3 });
    const res2 = await fetch(`http://127.0.0.1:${port}/api/cron/purge-audit-logs`, { method: "POST", headers: { authorization: "Bearer " + [["test-cron-", "secret-"].join(""), "12345678"].join("") } });
    expect(res2.status).toBe(200);
    const body2 = (await res2.json()) as any;
    expect(body2.deletedCount).toBe(3);
    expect(typeof body2.deletedCount).toBe("number");
  });

  it("7. /api/cron/purge-hq-reports 24시간 경과 객체 배치 삭제", async () => {
    const port = await getPort();
    const res = await fetch(`http://127.0.0.1:${port}/api/cron/purge-hq-reports`, { method: "POST", headers: { authorization: "Bearer " + [["test-cron-", "secret-"].join(""), "12345678"].join("") } });
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.count).toBe(2);
    expect(body.blobsDeleted).toBe(2);
    expect(mockStorageDeleteStale).toHaveBeenCalledWith("hq-reports/", 86400000);
    expect(mockHqReportBlobQuery.where).toHaveBeenCalledWith("expiresAt", "<", expect.anything());
  });

  it("8. /api/cron/scale-thresholds 개별 실행 성공", async () => {
    const port = await getPort();
    const res = await fetch(`http://127.0.0.1:${port}/api/cron/scale-thresholds`, { method: "POST", headers: { authorization: "Bearer " + [["test-cron-", "secret-"].join(""), "12345678"].join("") } });
    expect(res.status).toBe(200);
    expect(((await res.json()) as any).ok).toBe(true);
  });

  it("9. /api/hq-report/:token 쿠키 세션 MFA 인증, 1회용 토큰 소거, 감사로그", async () => {
    const port = await getPort();
    const token = ["test-token-", "single-use-12345"].join("");
    const buffer = Buffer.from("fake-excel-content");
    hqReportTokens.set(token, { key: "hq-reports/test.xlsx", filename: "test.xlsx", expiresAt: Date.now() + 600000, buffer, issuerOpenId: "pres-1" });

    // (1) 쿠키 세션 없음 -> 401
    mockAuthenticateRequest.mockRejectedValueOnce(new Error("No session"));
    const noSessionRes = await fetch(`http://127.0.0.1:${port}/api/hq-report/${token}`);
    expect(noSessionRes.status).toBe(401);

    // (2) 대표인데 mfaVerified false -> 403
    mockAuthenticateRequest.mockResolvedValueOnce({
      id: "pres-1", openId: "pres-1", role: "president", email: "pres@coway.test", mfaVerified: false,
    });
    const noMfaRes = await fetch(`http://127.0.0.1:${port}/api/hq-report/${token}`);
    expect(noMfaRes.status).toBe(403);

    // (3) 다른 openId 세션 -> 403
    mockAuthenticateRequest.mockResolvedValueOnce({
      id: "other-user", openId: "other-user", role: "president", email: "other@coway.test", mfaVerified: true,
    });
    const otherUserRes = await fetch(`http://127.0.0.1:${port}/api/hq-report/${token}`);
    expect(otherUserRes.status).toBe(403);

    // (4) 정상 -> 200 + 토큰 1회 소거 + 감사로그
    mockAuthenticateRequest.mockResolvedValueOnce({
      id: "pres-1", openId: "pres-1", role: "president", email: "pres@coway.test", mfaVerified: true,
    });
    const firstRes = await fetch(`http://127.0.0.1:${port}/api/hq-report/${token}`);
    expect(firstRes.status).toBe(200);
    expect(firstRes.headers.get("cache-control")).toBe("no-store");
    expect(await firstRes.text()).toBe("fake-excel-content");
    expect(mockCreateAuditLog).toHaveBeenCalledWith(expect.objectContaining({ action: "intake.hq_report_download", actorId: "pres-1", entityId: token.slice(0, 8) }));

    // (5) 같은 토큰 2회째 -> 404
    mockAuthenticateRequest.mockResolvedValueOnce({
      id: "pres-1", openId: "pres-1", role: "president", email: "pres@coway.test", mfaVerified: true,
    });
    const secondRes = await fetch(`http://127.0.0.1:${port}/api/hq-report/${token}`);
    expect(secondRes.status).toBe(404);
    expect(((await secondRes.json()) as any).error).toBe("NOT_FOUND");
  });

  it("10. 스텝 실패 시 captureServerError 완료(await) 후 res.json 호출 순서 보장", async () => {
    callOrder.length = 0;
    mockCleanupEnvelopes.mockRejectedValueOnce(new Error("DB timeout for order test"));
    const port = await getPort();
    const res = await fetch(`http://127.0.0.1:${port}/api/cron/nightly`, {
      method: "POST", headers: { authorization: "Bearer test-cron-secret-12345678" },
    });
    expect(res.status).toBe(500);
    expect(callOrder).toEqual(["captureServerError:start", "captureServerError:end", "res.json"]);
  });
});
