import { describe, it, expect } from "vitest";
import { isRateLimited, RETRY_WAIT_MS } from "./retry429.mjs";

describe("retry429", () => {
  it("RETRY_WAIT_MS 상수 값 확인 (20000ms)", () => {
    expect(RETRY_WAIT_MS).toBe(20000);
  });

  it("429 문자열 포함 시 true 반환", () => {
    expect(isRateLimited({ consoleErrors: ["HTTP 429 rate limit exceeded"] })).toBe(true);
    expect(isRateLimited({ httpErrors: [{ status: 429, body: "rate limited" }] })).toBe(true);
  });

  it("Too Many Requests 포함 시 true 반환", () => {
    expect(isRateLimited({ consoleErrors: ["Too Many Requests occurred"] })).toBe(true);
    expect(isRateLimited({ httpErrors: [{ status: 400, body: "Too Many Requests" }] })).toBe(true);
  });

  it("429 없는 오류 시 false 반환", () => {
    expect(
      isRateLimited({
        consoleErrors: ["500 Internal Server Error"],
        httpErrors: [{ status: 500, body: "Internal Server Error" }],
      })
    ).toBe(false);
  });

  it("빈 배열 시 false 반환", () => {
    expect(isRateLimited({ consoleErrors: [], httpErrors: [] })).toBe(false);
    expect(isRateLimited({})).toBe(false);
    expect(isRateLimited(null)).toBe(false);
  });
});
