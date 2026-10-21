import { describe, it, expect, vi, beforeEach, afterAll, beforeAll } from "vitest";
import express from "express";
import http from "node:http";
import type { AddressInfo } from "node:net";

const { mockGet } = vi.hoisted(() => ({
  mockGet: vi.fn(),
}));

vi.mock("./firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        get: mockGet,
      })),
    })),
  },
}));

import { maintenanceGate, _resetCacheForTesting } from "./maintenanceGate.js";

describe("maintenanceGate middleware", () => {
  let server: http.Server;
  let baseUrl: string;
  let nextHandlerCalled: boolean;

  beforeAll(async () => {
    const app = express();
    app.use(maintenanceGate);
    app.get("/api/maintenance", (_req, res) => {
      nextHandlerCalled = true;
      res.status(200).json({ active: true });
    });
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
    _resetCacheForTesting();
    nextHandlerCalled = false;
  });

  it("(a) 꺼짐 통과", async () => {
    mockGet.mockResolvedValue({
      exists: true,
      data: () => ({ isEnabled: false }),
    });

    const res = await fetch(`${baseUrl}/api/trpc/public.submitConsultation`);
    expect(res.status).toBe(200);
    expect(nextHandlerCalled).toBe(true);
    const body = await res.json();
    expect(body).toEqual({ ok: true });
  });

  it("(b) 켜짐 지원서 제출 503 · 다음 핸들러 0회", async () => {
    mockGet.mockResolvedValue({
      exists: true,
      data: () => ({ isEnabled: true }),
    });

    const res = await fetch(`${baseUrl}/api/trpc/public.submitConsultation`);
    expect(res.status).toBe(503);
    expect(nextHandlerCalled).toBe(false);
    const body = await res.json();
    expect(body).toEqual({
      error: "MAINTENANCE",
      message: "현재 점검 중입니다. 잠시 후 다시 접속해 주세요.",
    });
  });

  it("(c) %2C 배치 503", async () => {
    mockGet.mockResolvedValue({
      exists: true,
      data: () => ({ isEnabled: true }),
    });

    const res = await fetch(`${baseUrl}/api/trpc/public.config%2Cpublic.submitConsultation`);
    expect(res.status).toBe(503);
    expect(nextHandlerCalled).toBe(false);
  });

  it("(d) /api/maintenance 통과", async () => {
    mockGet.mockResolvedValue({
      exists: true,
      data: () => ({ isEnabled: true }),
    });

    const res = await fetch(`${baseUrl}/api/maintenance`);
    expect(res.status).toBe(200);
    expect(nextHandlerCalled).toBe(true);
    const body = await res.json();
    expect(body).toEqual({ active: true });
  });

  it("(e) 조회 1초 초과 통과 (fail-open)", async () => {
    mockGet.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve({
        exists: true,
        data: () => ({ isEnabled: true }),
      }), 1500))
    );

    const res = await fetch(`${baseUrl}/api/trpc/public.submitConsultation`);
    expect(res.status).toBe(200);
    expect(nextHandlerCalled).toBe(true);
  }, 10000);
});
