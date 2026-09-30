import { describe, expect, it, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { assertRateLimit, resetRateLimitForTests } from "./rateLimit.js";
import { assertPublicIpLimit } from "./publicIpLimit.js";

describe("rateLimit TRPCError and publicIpLimit", () => {
  beforeEach(() => {
    resetRateLimitForTests();
  });

  it("throws TRPCError TOO_MANY_REQUESTS with exact Korean message on limit exceed", async () => {
    await assertRateLimit("user:test", { maxRequests: 2, windowMs: 60_000 });
    await assertRateLimit("user:test", { maxRequests: 2, windowMs: 60_000 });

    let caughtError: unknown;
    try {
      await assertRateLimit("user:test", { maxRequests: 2, windowMs: 60_000 });
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeInstanceOf(TRPCError);
    const trpcErr = caughtError as TRPCError;
    expect(trpcErr.code).toBe("TOO_MANY_REQUESTS");
    expect(trpcErr.message).toBe("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
  });

  it("isolates rate limits by scope and IP in assertPublicIpLimit", async () => {
    const ctxA = { req: { ip: "1.1.1.1" } };
    const ctxB = { req: { ip: "2.2.2.2" } };

    // Consume limits for ctxA
    await assertPublicIpLimit(ctxA, "scope-a", 1, 60_000);
    await expect(assertPublicIpLimit(ctxA, "scope-a", 1, 60_000)).rejects.toBeInstanceOf(TRPCError);

    // ctxB under scope-a should be unaffected
    await expect(assertPublicIpLimit(ctxB, "scope-a", 1, 60_000)).resolves.not.toThrow();

    // ctxA under scope-b should also be unaffected
    await expect(assertPublicIpLimit(ctxA, "scope-b", 1, 60_000)).resolves.not.toThrow();
  });

  it("uses the first IP from comma-separated IP string in assertPublicIpLimit", async () => {
    const ctx1 = { req: { ip: "203.0.113.195, 70.41.3.18, 150.172.238.178" } };
    const ctx2 = { req: { ip: "203.0.113.195" } };

    await assertPublicIpLimit(ctx1, "test-scope", 1, 60_000);
    // ctx2 has the same first IP, so it should be blocked immediately
    await expect(assertPublicIpLimit(ctx2, "test-scope", 1, 60_000)).rejects.toBeInstanceOf(TRPCError);
  });
});
