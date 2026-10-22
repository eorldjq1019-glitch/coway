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

  describe("getKeyReadiness & validateCoreEnv 키 안전장치 (PL-B7c-1)", () => {
    it("31자 -> false, 32자 -> true, 공백 32개 -> false", async () => {
      const { getKeyReadiness } = await import("./env.js");

      // 31자
      process.env.SENSITIVE_ENVELOPE_KEY = "a".repeat(31);
      process.env.IP_HASH_SECRET = "b".repeat(31);
      expect(getKeyReadiness()).toEqual({ envelope: false, ipHash: false });

      // 32자
      process.env.SENSITIVE_ENVELOPE_KEY = "a".repeat(32);
      process.env.IP_HASH_SECRET = "b".repeat(32);
      expect(getKeyReadiness()).toEqual({ envelope: true, ipHash: true });

      // 공백 32개
      process.env.SENSITIVE_ENVELOPE_KEY = " ".repeat(32);
      process.env.IP_HASH_SECRET = " ".repeat(32);
      expect(getKeyReadiness()).toEqual({ envelope: false, ipHash: false });
    });

    it("운영 + 두 키 없음 -> throw 없음, console.error 1회, getKeyReadiness 둘 다 false, 키 값 노출 없음", async () => {
      process.env.NODE_ENV = "production";
      process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({ project_id: "test" });
      process.env.SUPABASE_URL = "https://example.supabase.co";
      process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";
      process.env.UPSTASH_REDIS_REST_URL = "https://upstash.example.com";
      process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
      delete process.env.SENSITIVE_ENVELOPE_KEY;
      delete process.env.IP_HASH_SECRET;

      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const { validateCoreEnv, getKeyReadiness } = await import("./env.js");

      expect(() => validateCoreEnv()).not.toThrow();
      expect(errorSpy).toHaveBeenCalledTimes(1);
      const errorMsg = errorSpy.mock.calls[0].join(" ");
      expect(errorMsg).toContain("[CONFIG]");
      expect(errorMsg).toContain("2단계 배포에서 기동 거부 예정");
      expect(getKeyReadiness()).toEqual({ envelope: false, ipHash: false });

      // 키 값이 31자 미만으로 주어졌을 때 출력 문자열에 키 값이 없음 (키 이름만 출력)
      const secretVal = "my-super-secret-envelope-short";
      process.env.SENSITIVE_ENVELOPE_KEY = secretVal;
      errorSpy.mockClear();
      validateCoreEnv();
      expect(errorSpy).toHaveBeenCalledTimes(1);
      const errorMsgWithVal = errorSpy.mock.calls[0].join(" ");
      expect(errorMsgWithVal).not.toContain(secretVal);
      expect(errorMsgWithVal).toContain("SENSITIVE_ENVELOPE_KEY");

      errorSpy.mockRestore();
    });
  });
});
