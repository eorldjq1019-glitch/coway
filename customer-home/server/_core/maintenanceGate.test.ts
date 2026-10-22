import { describe, it, expect, vi, beforeEach, afterAll, beforeAll } from "vitest";
import express from "express";
import http from "node:http";
import type { AddressInfo } from "node:net";

const { mockListFeatureFlags, mockListFeatureFlagsWithState } = vi.hoisted(() => ({
  mockListFeatureFlags: vi.fn(),
  mockListFeatureFlagsWithState: vi.fn(),
}));

vi.mock("../db/featureFlags.js", () => ({
  listFeatureFlags: mockListFeatureFlags,
  listFeatureFlagsWithState: mockListFeatureFlagsWithState,
}));

import { maintenanceGate } from "./maintenanceGate.js";

describe("maintenanceGate middleware", () => {
  let server: http.Server;
  let baseUrl: string;
  let nextHandlerCalled: boolean;

  beforeAll(async () => {
    const app = express();
    app.use(maintenanceGate);
    app.all("*", (_req, res) => {
      nextHandlerCalled = true;
      res.status(200).json({ ok: true });
    });
    // Malformed URI (%E0%A4%A) handler when maintenanceGate calls next()
    app.use((_err: any, _req: any, res: any, _next: any) => {
      nextHandlerCalled = true;
      res.status(200).json({ ok: true });
    });

    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  beforeEach(() => {
    vi.clearAllMocks();
    nextHandlerCalled = false;
    // Default fallback: wrap mockListFeatureFlags if mockListFeatureFlagsWithState is not explicitly overridden
    mockListFeatureFlagsWithState.mockImplementation(async () => {
      const flags = await mockListFeatureFlags();
      return { flags: flags ?? [], state: "fresh" };
    });
  });

  it("(a) 꺼짐 → 아무 경로 통과", async () => {
    mockListFeatureFlags.mockResolvedValue([
      { key: "emergency_killswitch", isEnabled: false },
    ]);

    const res = await fetch(`${baseUrl}/api/trpc/consultations.create`);
    expect(res.status).toBe(200);
    expect(nextHandlerCalled).toBe(true);
    const body = await res.json();
    expect(body).toEqual({ ok: true });
  });

  it("(b) 켜짐 → /api/trpc/consultations.create 503 이고 다음 핸들러 호출 0회", async () => {
    mockListFeatureFlags.mockResolvedValue([
      { key: "emergency_killswitch", isEnabled: true },
    ]);

    const res = await fetch(`${baseUrl}/api/trpc/consultations.create`);
    expect(res.status).toBe(503);
    expect(nextHandlerCalled).toBe(false);
    const body = await res.json();
    expect(body).toEqual({
      error: "MAINTENANCE",
      message: "현재 점검 중입니다. 잠시 후 다시 접속해 주세요.",
    });
  });

  it("(c) 켜짐 → /api/health·featureFlags.publicFlags·auth.me 통과", async () => {
    mockListFeatureFlags.mockResolvedValue([
      { key: "emergency_killswitch", isEnabled: true },
    ]);

    // /api/health
    nextHandlerCalled = false;
    const resHealth = await fetch(`${baseUrl}/api/health`);
    expect(resHealth.status).toBe(200);
    expect(nextHandlerCalled).toBe(true);

    // /api/trpc/featureFlags.publicFlags
    nextHandlerCalled = false;
    const resFlags = await fetch(`${baseUrl}/api/trpc/featureFlags.publicFlags`);
    expect(resFlags.status).toBe(200);
    expect(nextHandlerCalled).toBe(true);

    // /api/trpc/auth.me
    nextHandlerCalled = false;
    const resAuth = await fetch(`${baseUrl}/api/trpc/auth.me`);
    expect(resAuth.status).toBe(200);
    expect(nextHandlerCalled).toBe(true);
  });

  it("(d) 켜짐 → 배치 featureFlags.publicFlags,consultations.create 503", async () => {
    mockListFeatureFlags.mockResolvedValue([
      { key: "emergency_killswitch", isEnabled: true },
    ]);

    const res = await fetch(`${baseUrl}/api/trpc/featureFlags.publicFlags,consultations.create`);
    expect(res.status).toBe(503);
    expect(nextHandlerCalled).toBe(false);
  });

  it("(e) 켜짐 → /api/cron/...·/api/track 503", async () => {
    mockListFeatureFlags.mockResolvedValue([
      { key: "emergency_killswitch", isEnabled: true },
    ]);

    const resCron = await fetch(`${baseUrl}/api/cron/some-job`);
    expect(resCron.status).toBe(503);
    expect(nextHandlerCalled).toBe(false);

    const resTrack = await fetch(`${baseUrl}/api/track`, { method: "POST" });
    expect(resTrack.status).toBe(503);
    expect(nextHandlerCalled).toBe(false);
  });

  it("(f) 플래그 조회가 1초 넘게 걸리면 통과", async () => {
    // 1초 이상 지연되는 Promise 반환
    mockListFeatureFlags.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve([{ key: "emergency_killswitch", isEnabled: true }]), 1500))
    );

    const res = await fetch(`${baseUrl}/api/trpc/consultations.create`);
    expect(res.status).toBe(200);
    expect(nextHandlerCalled).toBe(true);
  }, 10000);

  it("2차: 켜짐 → 인코딩된 쉼표(%2C, %2c) 배치 및 잘못된 인코딩 503 차단, 허용 프로시저만 통과", async () => {
    mockListFeatureFlags.mockResolvedValue([
      { key: "emergency_killswitch", isEnabled: true },
    ]);

    // /api/trpc/auth.me%2Cconsultations.create 503 · 다음 핸들러 0회
    nextHandlerCalled = false;
    const resUpper = await fetch(`${baseUrl}/api/trpc/auth.me%2Cconsultations.create`);
    expect(resUpper.status).toBe(503);
    expect(nextHandlerCalled).toBe(false);

    // /api/trpc/auth.me%2cconsultations.create (소문자) 503
    nextHandlerCalled = false;
    const resLower = await fetch(`${baseUrl}/api/trpc/auth.me%2cconsultations.create`);
    expect(resLower.status).toBe(503);
    expect(nextHandlerCalled).toBe(false);

    // /api/trpc/%E0%A4%A (잘못된 인코딩) 503
    nextHandlerCalled = false;
    const resMalformed = await fetch(`${baseUrl}/api/trpc/%E0%A4%A`);
    expect(resMalformed.status).toBe(503);
    expect(nextHandlerCalled).toBe(false);

    // /api/trpc/auth.me 통과
    nextHandlerCalled = false;
    const resAuth = await fetch(`${baseUrl}/api/trpc/auth.me`);
    expect(resAuth.status).toBe(200);
    expect(nextHandlerCalled).toBe(true);

    // /api/trpc/featureFlags.publicFlags%2Cauth.me 통과
    nextHandlerCalled = false;
    const resBoth = await fetch(`${baseUrl}/api/trpc/featureFlags.publicFlags%2Cauth.me`);
    expect(resBoth.status).toBe(200);
    expect(nextHandlerCalled).toBe(true);
  });

  describe("PL-W1C: 킬스위치 상태 불명 시 민감 경로 차단 (MAINTENANCE_UNKNOWN)", () => {
    it("1. 타임아웃(가짜 타이머 1초 초과) + /api/trpc/consultationsExport.exportCsv → 503 MAINTENANCE_UNKNOWN", async () => {
      mockListFeatureFlags.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve([{ key: "emergency_killswitch", isEnabled: false }]), 1500))
      );
      mockListFeatureFlagsWithState.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({ flags: [{ key: "emergency_killswitch", isEnabled: false }], state: "fresh" }), 1500))
      );
      const res = await fetch(`${baseUrl}/api/trpc/consultationsExport.exportCsv`);
      expect(res.status).toBe(503);
      expect(nextHandlerCalled).toBe(false);
      const body = await res.json();
      expect(body).toEqual({ error: "MAINTENANCE_UNKNOWN" });
    }, 10000);

    it("2. 타임아웃 + 배치 /api/trpc/products.list,smsSend.send → 503 MAINTENANCE_UNKNOWN", async () => {
      mockListFeatureFlags.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve([{ key: "emergency_killswitch", isEnabled: false }]), 1500))
      );
      mockListFeatureFlagsWithState.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({ flags: [{ key: "emergency_killswitch", isEnabled: false }], state: "fresh" }), 1500))
      );
      const res = await fetch(`${baseUrl}/api/trpc/products.list,smsSend.send`);
      expect(res.status).toBe(503);
      expect(nextHandlerCalled).toBe(false);
      const body = await res.json();
      expect(body).toEqual({ error: "MAINTENANCE_UNKNOWN" });
    }, 10000);

    it("3. 타임아웃 + %2C 인코딩 배치 → 503 MAINTENANCE_UNKNOWN", async () => {
      mockListFeatureFlags.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve([{ key: "emergency_killswitch", isEnabled: false }]), 1500))
      );
      mockListFeatureFlagsWithState.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({ flags: [{ key: "emergency_killswitch", isEnabled: false }], state: "fresh" }), 1500))
      );
      const res = await fetch(`${baseUrl}/api/trpc/products.list%2CsmsSend.send`);
      expect(res.status).toBe(503);
      expect(nextHandlerCalled).toBe(false);
      const body = await res.json();
      expect(body).toEqual({ error: "MAINTENANCE_UNKNOWN" });
    }, 10000);

    it("4. 타임아웃 + 잘못된 인코딩(%E0%A4%A)이 섞인 비민감 경로 → 예외 없이 통과", async () => {
      mockListFeatureFlags.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve([{ key: "emergency_killswitch", isEnabled: false }]), 1500))
      );
      mockListFeatureFlagsWithState.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({ flags: [{ key: "emergency_killswitch", isEnabled: false }], state: "fresh" }), 1500))
      );
      const res = await fetch(`${baseUrl}/api/trpc/%E0%A4%A`);
      expect(res.status).toBe(200);
      expect(nextHandlerCalled).toBe(true);
    }, 10000);

    it("5. state:failed + 계좌 조회 경로(/api/trpc/partnerPortal.getBankAccount) → 503 MAINTENANCE_UNKNOWN", async () => {
      mockListFeatureFlagsWithState.mockResolvedValue({
        flags: [{ key: "emergency_killswitch", isEnabled: false }],
        state: "failed",
      });
      const res = await fetch(`${baseUrl}/api/trpc/partnerPortal.getBankAccount`);
      expect(res.status).toBe(503);
      expect(nextHandlerCalled).toBe(false);
      const body = await res.json();
      expect(body).toEqual({ error: "MAINTENANCE_UNKNOWN" });
    });

    it("6. 함수가 throw + 민감 → 503, 비민감 → 통과", async () => {
      mockListFeatureFlags.mockRejectedValue(new Error("Firestore unavailable"));
      mockListFeatureFlagsWithState.mockRejectedValue(new Error("Firestore unavailable"));

      // 민감: partnerAdmin.revealBankAccount
      const resSensitive = await fetch(`${baseUrl}/api/trpc/partnerAdmin.revealBankAccount`);
      expect(resSensitive.status).toBe(503);
      expect(nextHandlerCalled).toBe(false);
      const body = await resSensitive.json();
      expect(body).toEqual({ error: "MAINTENANCE_UNKNOWN" });

      // 비민감: products.list
      nextHandlerCalled = false;
      const resNonSensitive = await fetch(`${baseUrl}/api/trpc/products.list`);
      expect(resNonSensitive.status).toBe(200);
      expect(nextHandlerCalled).toBe(true);
    });

    it("7. 함수 throw + 비민감 /api/trpc/products.list → 통과(기존 f 유지)", async () => {
      mockListFeatureFlags.mockRejectedValue(new Error("Firestore timeout"));
      mockListFeatureFlagsWithState.mockRejectedValue(new Error("Firestore timeout"));
      const res = await fetch(`${baseUrl}/api/trpc/products.list`);
      expect(res.status).toBe(200);
      expect(nextHandlerCalled).toBe(true);
    });

    it("8. /api/health → 상태 unknown 이어도 언제나 통과", async () => {
      mockListFeatureFlags.mockRejectedValue(new Error("Firestore down"));
      mockListFeatureFlagsWithState.mockRejectedValue(new Error("Firestore down"));
      const res = await fetch(`${baseUrl}/api/health`);
      expect(res.status).toBe(200);
      expect(nextHandlerCalled).toBe(true);
    });

    it("9. 정상(fresh, 킬스위치 off) + 민감 → 통과", async () => {
      mockListFeatureFlagsWithState.mockResolvedValue({
        flags: [{ key: "emergency_killswitch", isEnabled: false }],
        state: "fresh",
      });
      const res = await fetch(`${baseUrl}/api/trpc/consultationsExport.exportCsv`);
      expect(res.status).toBe(200);
      expect(nextHandlerCalled).toBe(true);
    });
  });
});
