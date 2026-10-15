import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  buildHealthHandler,
  resetSupabaseHealthCacheForTest,
} from "./_core/health.js";

let mockIsConfigured = true;
const mockHealthCheck = vi.fn();

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => mockIsConfigured,
  getSupabaseClient: () => ({
    healthCheck: (...args: any[]) => mockHealthCheck(...args),
  }),
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn().mockReturnValue({
      limit: vi.fn().mockReturnValue({
        get: vi.fn().mockResolvedValue({ docs: [] }),
      }),
    }),
  },
  firestoreEmulatorHost: null,
}));

function mockReqRes(options: { verbose?: string; token?: string } = {}) {
  const req: any = {
    query: { verbose: options.verbose || "1" },
    headers: options.token ? { "x-health-token": options.token } : { "x-health-token": "secret-token" },
  };
  let capturedStatus = 200;
  let capturedJson: any = null;
  const res: any = {
    status: (s: number) => {
      capturedStatus = s;
      return res;
    },
    json: (j: any) => {
      capturedJson = j;
      return res;
    },
  };
  return { req, res, getStatus: () => capturedStatus, getJson: () => capturedJson };
}

describe("healthSupabase", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetSupabaseHealthCacheForTest();
    mockIsConfigured = true;
    mockHealthCheck.mockResolvedValue(true);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const baseEnv: any = {
    NODE_ENV: "production",
    HEALTH_TOKEN: "secret-token",
  };

  it("Not configured -> supabase is 'disabled'", async () => {
    mockIsConfigured = false;
    const handler = buildHealthHandler(null, baseEnv);
    const { req, res, getJson } = mockReqRes();

    await handler(req, res);

    const json = getJson();
    expect(json.checks.supabase).toBe("disabled");
    expect(json.warnings).not.toContain("supabase_unreachable");
    expect(mockHealthCheck).toHaveBeenCalledTimes(0);
  });

  it("healthCheck returns true -> supabase is 'ok'", async () => {
    mockIsConfigured = true;
    mockHealthCheck.mockResolvedValue(true);

    const handler = buildHealthHandler(null, baseEnv);
    const { req, res, getJson } = mockReqRes();

    await handler(req, res);

    const json = getJson();
    expect(json.checks.supabase).toBe("ok");
    expect(json.warnings).not.toContain("supabase_unreachable");
    expect(mockHealthCheck).toHaveBeenCalledTimes(1);
  });

  it("healthCheck returns false -> supabase is 'unreachable', warning added, overall ok remains true", async () => {
    mockIsConfigured = true;
    mockHealthCheck.mockResolvedValue(false);

    const handler = buildHealthHandler(null, baseEnv);
    const { req, res, getStatus, getJson } = mockReqRes();

    await handler(req, res);

    const json = getJson();
    expect(json.ok).toBe(true);
    expect(getStatus()).toBe(200);
    expect(json.checks.supabase).toBe("unreachable");
    expect(json.warnings).toContain("supabase_unreachable");
  });

  it("healthCheck takes 3s -> aborts at 2s timeout with 'unreachable'", async () => {
    vi.useFakeTimers();
    mockIsConfigured = true;

    mockHealthCheck.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve(true), 3000))
    );

    const handler = buildHealthHandler(null, baseEnv);
    const { req, res, getJson } = mockReqRes();

    const runPromise = handler(req, res);

    await vi.advanceTimersByTimeAsync(2100);
    await runPromise;

    const json = getJson();
    expect(json.checks.supabase).toBe("unreachable");
    expect(json.warnings).toContain("supabase_unreachable");
  });

  it("called twice within 60s -> healthCheck called only once (cached)", async () => {
    mockIsConfigured = true;
    mockHealthCheck.mockResolvedValue(true);

    const handler = buildHealthHandler(null, baseEnv);

    const call1 = mockReqRes();
    await handler(call1.req, call1.res);
    expect(call1.getJson().checks.supabase).toBe("ok");
    expect(mockHealthCheck).toHaveBeenCalledTimes(1);

    const call2 = mockReqRes();
    await handler(call2.req, call2.res);
    expect(call2.getJson().checks.supabase).toBe("ok");
    expect(mockHealthCheck).toHaveBeenCalledTimes(1);
  });
});
