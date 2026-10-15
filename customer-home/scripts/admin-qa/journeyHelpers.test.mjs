import { describe, it, expect } from "vitest";
import {
  uniquePhone,
  uniqueContractNo,
  kstToday,
  kstYearMonth,
  readEnvValue,
  ensureAdminOrigin,
} from "./journeyHelpers.mjs";

describe("journeyHelpers", () => {
  it("uniquePhone generates 010-9XXX-XXXX format and ensures uniqueness/seed behavior", () => {
    const p1 = uniquePhone();
    const p2 = uniquePhone();
    expect(p1).toMatch(/^010-9\d{3}-\d{4}$/);
    expect(p2).toMatch(/^010-9\d{3}-\d{4}$/);
    
    // Different seeds produce different phones
    const s1 = uniquePhone("seed-1");
    const s2 = uniquePhone("seed-2");
    expect(s1).toMatch(/^010-9\d{3}-\d{4}$/);
    expect(s2).toMatch(/^010-9\d{3}-\d{4}$/);
    expect(s1).not.toBe(s2);
  });

  it("uniqueContractNo generates alphanumeric 12 characters", () => {
    const c1 = uniqueContractNo();
    const c2 = uniqueContractNo();
    expect(c1).toHaveLength(12);
    expect(c1).toMatch(/^[0-9A-Z]{12}$/);
    expect(c2).toMatch(/^[0-9A-Z]{12}$/);
    expect(c1).not.toBe(c2);
  });

  it("kstToday and kstYearMonth handle UTC to KST (+9h) boundary correctly", () => {
    // 2026-10-15 23:30 UTC should be 2026-10-16 08:30 KST (next day)
    const boundaryUtc = new Date("2026-10-15T23:30:00Z");
    expect(kstToday(boundaryUtc)).toBe("2026-10-16");
    expect(kstYearMonth(boundaryUtc)).toBe("2026-10");

    // Year boundary: 2025-12-31 20:00 UTC -> 2026-01-01 05:00 KST
    const yearBoundaryUtc = new Date("2025-12-31T20:00:00Z");
    expect(kstToday(yearBoundaryUtc)).toBe("2026-01-01");
    expect(kstYearMonth(yearBoundaryUtc)).toBe("2026-01");
  });

  it("readEnvValue parses unquoted and quoted values, stripping comments", () => {
    const sampleEnv = `
# Comment line
CRON_SECRET="my-super-secret"
PORT=3002
GO_LIVE_CHECK_UID='president-user-123' # inline comment
EMPTY_KEY=
ANOTHER_VAR=abc#not_comment_if_plain
`;
    expect(readEnvValue("CRON_SECRET", sampleEnv)).toBe("my-super-secret");
    expect(readEnvValue("PORT", sampleEnv)).toBe("3002");
    expect(readEnvValue("GO_LIVE_CHECK_UID", sampleEnv)).toBe("president-user-123");
    expect(readEnvValue("NON_EXISTENT", sampleEnv)).toBeNull();
  });

  it("ensureAdminOrigin does not navigate if origin already matches base", async () => {
    const gotoCalls = [];
    const fakePage = {
      url: () => "http://localhost:3002/ops-f4zbc3ay/dashboard",
      goto: async (url, opts) => { gotoCalls.push({ url, opts }); },
    };
    await ensureAdminOrigin(fakePage, "http://localhost:3002");
    expect(gotoCalls).toHaveLength(0);
  });

  it("ensureAdminOrigin navigates to base + /admin if origin is different", async () => {
    const gotoCalls = [];
    const fakePage = {
      url: () => "http://localhost:3021/apply",
      goto: async (url, opts) => { gotoCalls.push({ url, opts }); },
    };
    await ensureAdminOrigin(fakePage, "http://localhost:3002");
    expect(gotoCalls).toHaveLength(1);
    expect(gotoCalls[0].url).toBe("http://localhost:3002/admin");
  });

  it("exports submitQuickConsult function", async () => {
    const { submitQuickConsult } = await import("./journeyHelpers.mjs");
    expect(typeof submitQuickConsult).toBe("function");
  });
});

