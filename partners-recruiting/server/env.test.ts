import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("partners-recruiting server env validation", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("운영 환경(NODE_ENV=production)에서 필수 변수가 충족되면 통과한다", async () => {
    process.env.NODE_ENV = "production";
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({ project_id: "test" });
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";

    const { validateCoreEnv } = await import("./_core/env.js");
    expect(() => validateCoreEnv()).not.toThrow();
  });

  it("운영 환경에서 FIREBASE_SERVICE_ACCOUNT_JSON 누락 시 throw한다", async () => {
    process.env.NODE_ENV = "production";
    delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";

    const { validateCoreEnv } = await import("./_core/env.js");
    expect(() => validateCoreEnv()).toThrow("FIREBASE_SERVICE_ACCOUNT_JSON is required");
  });

  it("운영 환경에서 SUPABASE_URL 누락 시 throw한다", async () => {
    process.env.NODE_ENV = "production";
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({ project_id: "test" });
    delete process.env.SUPABASE_URL;
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";

    const { validateCoreEnv } = await import("./_core/env.js");
    expect(() => validateCoreEnv()).toThrow("SUPABASE_URL is required");
  });

  it("운영 환경에서 SUPABASE_SERVICE_ROLE_KEY 누락 시 throw한다", async () => {
    process.env.NODE_ENV = "production";
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({ project_id: "test" });
    process.env.SUPABASE_URL = "https://example.supabase.co";
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const { validateCoreEnv } = await import("./_core/env.js");
    expect(() => validateCoreEnv()).toThrow("SUPABASE_SERVICE_ROLE_KEY is required");
  });

  it("운영 환경에서 JWT_SECRET 및 UPSTASH_* 누락 시 배포가 깨지지 않는다 (fail-open)", async () => {
    process.env.NODE_ENV = "production";
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({ project_id: "test" });
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";
    delete process.env.JWT_SECRET;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { validateCoreEnv } = await import("./_core/env.js");
    expect(() => validateCoreEnv()).not.toThrow();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("UPSTASH_REDIS_REST_URL"));
    warnSpy.mockRestore();
  });
});
