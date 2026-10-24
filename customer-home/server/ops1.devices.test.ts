import { describe, expect, it } from "vitest";
import { computeOpsDashboard } from "./db/opsDashboard.js";

describe("PL-OPS1: 기기 점유율 백분율 계산 검증", () => {
  const defaultRange = { from: "2026-10-15", to: "2026-10-15" };

  it("analytics.devices = { mobile: 78, desktop: 124, bot: 5 } -> { mobile: 39, desktop: 61 }", () => {
    const res = computeOpsDashboard({
      leads: [],
      users: [],
      analytics: {
        uniqueVisitors: 100,
        devices: { mobile: 78, desktop: 124, bot: 5 },
      } as any,
      range: defaultRange,
    });
    expect(res.devices).toEqual({ mobile: 39, desktop: 61 });
  });

  it("{ mobile: 0, desktop: 0 } -> { mobile: 0, desktop: 0 }", () => {
    const res = computeOpsDashboard({
      leads: [],
      users: [],
      analytics: {
        uniqueVisitors: 0,
        devices: { mobile: 0, desktop: 0, bot: 0 },
      } as any,
      range: defaultRange,
    });
    expect(res.devices).toEqual({ mobile: 0, desktop: 0 });
  });

  it("{ mobile: 1, desktop: 2 } -> { mobile: 33, desktop: 67 }", () => {
    const res = computeOpsDashboard({
      leads: [],
      users: [],
      analytics: {
        uniqueVisitors: 3,
        devices: { mobile: 1, desktop: 2, bot: 0 },
      } as any,
      range: defaultRange,
    });
    expect(res.devices).toEqual({ mobile: 33, desktop: 67 });
  });

  it("analytics 없으면 null", () => {
    const res = computeOpsDashboard({
      leads: [],
      users: [],
      analytics: null,
      range: defaultRange,
    });
    expect(res.devices).toBeNull();
  });
});
