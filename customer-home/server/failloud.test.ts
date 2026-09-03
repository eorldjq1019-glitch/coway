import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { storagePut } from "./storage.js";
import { assertRateLimit, resetRateLimitForTests } from "./rateLimit.js";
import { captureServerError } from "./_core/monitoring.js";

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

describe("fail-loud configuration tests", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    process.env = { ...originalEnv };
    resetRateLimitForTests();
    vi.clearAllMocks();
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

    it("allows assertRateLimit with in-memory fallback and captures error once when Upstash Redis is missing", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.UPSTASH_REDIS_REST_URL;
      delete process.env.UPSTASH_REDIS_REST_TOKEN;

      await expect(assertRateLimit("prod-rate-key")).resolves.toBeUndefined();
      expect(captureServerError).toHaveBeenCalledTimes(1);
      expect(captureServerError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining("RATE_LIMIT_DEGRADED"),
        })
      );

      // Verify second call does not re-trigger captureServerError
      await expect(assertRateLimit("prod-rate-key-2")).resolves.toBeUndefined();
      expect(captureServerError).toHaveBeenCalledTimes(1);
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