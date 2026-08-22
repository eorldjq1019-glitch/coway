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
});
