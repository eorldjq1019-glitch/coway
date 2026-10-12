import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { Express, Request, Response, NextFunction } from "express";

describe("registerStorageProxy", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("FORGE URL 또는 KEY가 비어있을 때 next를 1회 호출하고 res.status를 호출하지 않는다", async () => {
    delete process.env.BUILT_IN_FORGE_API_URL;
    delete process.env.BUILT_IN_FORGE_API_KEY;

    let routeHandler: ((req: Request, res: Response, next: NextFunction) => Promise<void>) | null = null;
    const appMock = {
      get: vi.fn((path: string, handler: any) => {
        if (path === "/manus-storage/*") {
          routeHandler = handler;
        }
      }),
    } as unknown as Express;

    const { registerStorageProxy } = await import("./_core/storageProxy.js");
    registerStorageProxy(appMock);

    expect(routeHandler).toBeDefined();

    const req = {
      params: { 0: "sample/image.png" },
    } as unknown as Request;

    const res = {
      status: vi.fn().mockReturnThis(),
      send: vi.fn(),
      set: vi.fn(),
      redirect: vi.fn(),
    } as unknown as Response;

    const next = vi.fn();

    await routeHandler!(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it("FORGE URL과 KEY가 모두 설정되어 있을 때는 프록시 로직을 수행한다", async () => {
    process.env.BUILT_IN_FORGE_API_URL = "https://forge.example.com";
    process.env.BUILT_IN_FORGE_API_KEY = "test-forge-key";

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ url: "https://signed.example.com/asset.png" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    let routeHandler: ((req: Request, res: Response, next: NextFunction) => Promise<void>) | null = null;
    const appMock = {
      get: vi.fn((path: string, handler: any) => {
        if (path === "/manus-storage/*") {
          routeHandler = handler;
        }
      }),
    } as unknown as Express;

    const { registerStorageProxy } = await import("./_core/storageProxy.js");
    registerStorageProxy(appMock);

    const req = {
      params: { 0: "sample/image.png" },
    } as unknown as Request;

    const res = {
      status: vi.fn().mockReturnThis(),
      send: vi.fn(),
      set: vi.fn(),
      redirect: vi.fn(),
    } as unknown as Response;

    const next = vi.fn();

    await routeHandler!(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith(307, "https://signed.example.com/asset.png");
  });
});
