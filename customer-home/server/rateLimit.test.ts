import { describe, expect, it, beforeEach } from "vitest";
import { assertRateLimit, resetRateLimitForTests } from "./rateLimit";

describe("consultation rate limit", () => {
  beforeEach(() => resetRateLimitForTests());

  it("allows five requests and blocks the sixth in one window", async () => {
    for (let index = 0; index < 5; index += 1) {
      await assertRateLimit("ip:test", 1000);
    }
    await expect(assertRateLimit("ip:test", 1000)).rejects.toThrow("요청이 너무 많습니다");
  });

  it("resets after the window expires", async () => {
    for (let index = 0; index < 5; index += 1) {
      await assertRateLimit("ip:test", 1000);
    }
    await expect(assertRateLimit("ip:test", 901001)).resolves.not.toThrow();
  });

  it("uses explicitly injected mock Redis client and enforces rate limiting", async () => {
    let callCount = 0;
    const handler = async () => {
      callCount += 1;
      if (callCount > 2) {
        // [remainingTokens, effectiveLimit] where remainingTokens < 0 means success = false
        return [-1, 2];
      }
      return [2 - callCount, 2];
    };
    const mockRedis = {
      sadd: async () => 1,
      eval: handler,
      evalsha: handler,
    } as unknown as import("@upstash/redis").Redis;

    await expect(
      assertRateLimit("user:123", {
        maxRequests: 2,
        windowMs: 60000,
        redisClient: mockRedis,
      })
    ).resolves.toBeUndefined();

    await expect(
      assertRateLimit("user:123", {
        maxRequests: 2,
        windowMs: 60000,
        redisClient: mockRedis,
      })
    ).resolves.toBeUndefined();

    await expect(
      assertRateLimit("user:123", {
        maxRequests: 2,
        windowMs: 60000,
        redisClient: mockRedis,
      })
    ).rejects.toThrow("요청이 너무 많습니다");
  });
});

