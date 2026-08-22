import { describe, expect, it, beforeEach } from "vitest";
import { assertRateLimit, resetRateLimitForTests } from "./rateLimit.js";

describe("consultation rate limit", () => {
  beforeEach(() => resetRateLimitForTests());
  it("allows five requests and blocks the sixth in one window", () => {
    for (let index = 0; index < 5; index += 1) assertRateLimit("ip:test", 1000);
    expect(() => assertRateLimit("ip:test", 1000)).toThrow("요청이 너무 많습니다");
  });
  it("resets after the window expires", () => {
    for (let index = 0; index < 5; index += 1) assertRateLimit("ip:test", 1000);
    expect(() => assertRateLimit("ip:test", 901001)).not.toThrow();
  });
});
