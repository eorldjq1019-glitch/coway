import { describe, expect, it } from "vitest";
import { isSharePlanExpired } from "./db";

describe("shared rental plan expiration", () => {
  const now = new Date("2026-08-14T00:00:00.000Z");

  it("keeps links valid strictly before their expiry", () => {
    expect(isSharePlanExpired(new Date("2026-08-14T00:00:01.000Z"), now)).toBe(false);
  });

  it("expires links at and after their expiry time", () => {
    expect(isSharePlanExpired(new Date("2026-08-14T00:00:00.000Z"), now)).toBe(true);
    expect(isSharePlanExpired(new Date("2026-08-13T23:59:59.000Z"), now)).toBe(true);
  });
});
