import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { storagePut } from "./storage.js";
import { assertRateLimit, resetRateLimitForTests } from "./rateLimit.js";

describe("fail-loud configuration tests", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetRateLimitForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    process.env = { ...originalEnv };
    resetRateLimitForTests();
  });

  describe("production mode", () => {
    it("rejects storagePut when R2 credentials are missing", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.R2_ACCOUNT_ID;
      delete process.env.R2_ACCESS_KEY_ID;
      delete process.env.R2_SECRET_ACCESS_KEY;

      await expect(storagePut("test-file.jpg", Buffer.from("data"))).rejects.toThrow(
        "STORAGE_NOT_CONFIGURED"
      );
    });

    it("rejects assertRateLimit when Upstash Redis is missing", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.UPSTASH_REDIS_REST_URL;
      delete process.env.UPSTASH_REDIS_REST_TOKEN;

      await expect(assertRateLimit("prod-rate-key")).rejects.toThrow(
        "RATE_LIMIT_NOT_CONFIGURED"
      );
    });
  });

  describe("development mode", () => {
    it("allows storagePut fallback when R2 credentials are missing", async () => {
      vi.stubEnv("NODE_ENV", "development");
      delete process.env.R2_ACCOUNT_ID;
      delete process.env.R2_ACCESS_KEY_ID;
      delete process.env.R2_SECRET_ACCESS_KEY;

      const result = await storagePut("test-file.jpg", Buffer.from("data"));
      expect(result.url).toMatch(/^\/assets\/test-file/);
    });

    it("allows in-memory rate limiting when Upstash Redis is missing", async () => {
      vi.stubEnv("NODE_ENV", "development");
      delete process.env.UPSTASH_REDIS_REST_URL;
      delete process.env.UPSTASH_REDIS_REST_TOKEN;

      await expect(assertRateLimit("dev-rate-key")).resolves.toBeUndefined();
    });
  });
});