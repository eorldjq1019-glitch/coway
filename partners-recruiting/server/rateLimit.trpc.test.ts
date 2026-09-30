import { describe, expect, it, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { assertRateLimit, resetRateLimitForTests } from "./rateLimit.js";

describe("partners rateLimit TRPCError", () => {
  beforeEach(() => {
    resetRateLimitForTests();
  });

  it("throws TRPCError with TOO_MANY_REQUESTS and exact message when limit is exceeded", async () => {
    for (let index = 0; index < 5; index += 1) {
      await assertRateLimit("ip:test-trpc", 1000);
    }

    let caughtError: unknown;
    try {
      await assertRateLimit("ip:test-trpc", 1000);
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeInstanceOf(TRPCError);
    const trpcErr = caughtError as TRPCError;
    expect(trpcErr.code).toBe("TOO_MANY_REQUESTS");
    expect(trpcErr.message).toBe("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
  });
});
