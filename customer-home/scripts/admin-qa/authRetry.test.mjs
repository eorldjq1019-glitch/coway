import { describe, it, expect } from "vitest";
import { isUnauthed, RELOGIN_SETTLE_MS } from "./authRetry.mjs";

describe("authRetry", () => {
  it("returns true when status is 401", () => {
    expect(isUnauthed(401, "")).toBe(true);
  });

  it("returns true when bodyText contains Please login", () => {
    expect(isUnauthed(500, "Error: Please login to proceed")).toBe(true);
  });

  it("returns false when status is 200", () => {
    expect(isUnauthed(200, JSON.stringify({ result: { data: {} } }))).toBe(false);
  });

  it("returns false when status is 403", () => {
    expect(isUnauthed(403, "Forbidden resource")).toBe(false);
  });
});
