import { describe, it, expect, vi, beforeEach, afterAll, beforeAll } from "vitest";
import express from "express";
import http from "node:http";
import type { AddressInfo } from "node:net";

const { mockListFeatureFlags } = vi.hoisted(() => ({
  mockListFeatureFlags: vi.fn(),
}));

vi.mock("../db/featureFlags.js", () => ({
  listFeatureFlags: mockListFeatureFlags,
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
});
