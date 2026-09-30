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
    process.env.UPSTASH_REDIS_REST_URL = "https://upstash.example.com";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";

    const { validateCoreEnv } = await import("./env.js");
    expect(() => validateCoreEnv()).not.toThrow();
  });

  it("운영 환경에서 FIREBASE_SERVICE_ACCOUNT_JSON 누락 시 throw한다", async () => {
    process.env.NODE_ENV = "production";
    delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";
    process.env.UPSTASH_REDIS_REST_URL = "https://upstash.example.com";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";

    const { validateCoreEnv } = await import("./env.js");
    expect(() => validateCoreEnv()).toThrow("FIREBASE_SERVICE_ACCOUNT_JSON is required");
  });

  it("운영 환경에서 SUPABASE_URL 누락 시 throw한다", async () => {
    process.env.NODE_ENV = "production";
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({ project_id: "test" });
    delete process.env.SUPABASE_URL;
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";
    process.env.UPSTASH_REDIS_REST_URL = "https://upstash.example.com";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";

    const { validateCoreEnv } = await import("./env.js");
    expect(() => validateCoreEnv()).toThrow("SUPABASE_URL is required");
  });

  it("운영 환경에서 SUPABASE_SERVICE_ROLE_KEY 누락 시 throw한다", async () => {
    process.env.NODE_ENV = "production";
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({ project_id: "test" });
    process.env.SUPABASE_URL = "https://example.supabase.co";
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.UPSTASH_REDIS_REST_URL = "https://upstash.example.com";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";

    const { validateCoreEnv } = await import("./env.js");
    expect(() => validateCoreEnv()).toThrow("SUPABASE_SERVICE_ROLE_KEY is required");
  });

  it("운영 환경에서 UPSTASH_REDIS_REST_URL 또는 TOKEN 누락 시 throw한다 (fail-closed)", async () => {
    process.env.NODE_ENV = "production";
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({ project_id: "test" });
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;

    const { validateCoreEnv } = await import("./env.js");
    expect(() => validateCoreEnv()).toThrow("UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required");
  });

  it("운영 환경에서 Upstash가 있으면 JWT_SECRET이 없어도 통과한다", async () => {
    process.env.NODE_ENV = "production";
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({ project_id: "test" });
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";
    process.env.UPSTASH_REDIS_REST_URL = "https://upstash.example.com";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
    delete process.env.JWT_SECRET;

    const { validateCoreEnv } = await import("./env.js");
    expect(() => validateCoreEnv()).not.toThrow();
  });

  it("개발 환경에서는 UPSTASH 누락 시 throw하지 않는다", async () => {
    process.env.NODE_ENV = "development";
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;

    const { validateCoreEnv } = await import("./env.js");
    expect(() => validateCoreEnv()).not.toThrow();
  });

  it("운영 환경 필수 변수를 다 채우고 SENSITIVE_ENVELOPE_KEY가 32자 미만이면 throw하지 않고 console.warn이 호출된다", async () => {
    process.env.NODE_ENV = "production";
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({ project_id: "test" });
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";
    process.env.UPSTASH_REDIS_REST_URL = "https://upstash.example.com";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
    process.env.SENSITIVE_ENVELOPE_KEY = "short";

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { validateCoreEnv } = await import("./env.js");
    expect(() => validateCoreEnv()).not.toThrow();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("SENSITIVE_ENVELOPE_KEY"));
    warnSpy.mockRestore();
  });

  it("운영 환경 필수 변수를 다 채우고 SENSITIVE_ENVELOPE_KEY가 32자 이상이면 경고가 호출되지 않는다", async () => {
    process.env.NODE_ENV = "production";
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({ project_id: "test" });
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";
    process.env.UPSTASH_REDIS_REST_URL = "https://upstash.example.com";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
    process.env.SENSITIVE_ENVELOPE_KEY = "12345678901234567890123456789012";

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { validateCoreEnv } = await import("./env.js");
    expect(() => validateCoreEnv()).not.toThrow();
    const keyWarns = warnSpy.mock.calls.filter((args) => args.some((arg) => typeof arg === "string" && arg.includes("SENSITIVE_ENVELOPE_KEY")));
    expect(keyWarns.length).toBe(0);
    warnSpy.mockRestore();
  });
});

