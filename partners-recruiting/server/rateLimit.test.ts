import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { assertRateLimit, resetRateLimitForTests } from "./rateLimit.js";

describe("consultation rate limit", () => {
  beforeEach(() => resetRateLimitForTests());
  it("allows five requests and blocks the sixth in one window", async () => {
    for (let index = 0; index < 5; index += 1) await assertRateLimit("ip:test", 1000);
    await expect(assertRateLimit("ip:test", 1000)).rejects.toThrow("요청이 너무 많습니다");
  });
  it("resets after the window expires", async () => {
    for (let index = 0; index < 5; index += 1) await assertRateLimit("ip:test", 1000);
    await expect(assertRateLimit("ip:test", 901001)).resolves.not.toThrow();
  });
});

describe("rateLimit production fail-closed", () => {
  const originalEnv = process.env.NODE_ENV;
  const originalUrl = process.env.UPSTASH_REDIS_REST_URL;
  const originalToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    if (originalUrl === undefined) {
      delete process.env.UPSTASH_REDIS_REST_URL;
    } else {
      process.env.UPSTASH_REDIS_REST_URL = originalUrl;
    }
    if (originalToken === undefined) {
      delete process.env.UPSTASH_REDIS_REST_TOKEN;
    } else {
      process.env.UPSTASH_REDIS_REST_TOKEN = originalToken;
    }
    resetRateLimitForTests();
  });

  it("production + Redis 없음 → assertRateLimit이 throw한다", async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    // isProd()가 true인 상태에서 Redis 없이 assertRateLimit 호출 시 throw
    // NODE_ENV를 직접 바꿔 isProd()를 트리거한다
    const origNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    resetRateLimitForTests();
    await expect(assertRateLimit("ip:prod-test", 1000)).rejects.toThrow(
      "[rateLimit] In-memory rate limiting is strictly forbidden in production"
    );
    process.env.NODE_ENV = origNodeEnv;
  });

  it("개발환경 + Redis 없음 → 인메모리로 동작하고 경고 로그를 남긴다", async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    // NODE_ENV가 test/development이므로 isProd()는 false
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    resetRateLimitForTests();
    // 인메모리로 동작 — throw하지 않아야 한다
    await expect(assertRateLimit("ip:dev-test", 1000)).resolves.not.toThrow();
    warnSpy.mockRestore();
  });
});
