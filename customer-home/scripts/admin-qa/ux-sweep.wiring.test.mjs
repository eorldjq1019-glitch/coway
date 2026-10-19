import { describe, it, expect } from "vitest";
import { runUxSweep } from "./ux-sweep.mjs";
import { phaseExitCode } from "./run-inside-exit.mjs";

describe("QAF2: run-inside-exit phaseExitCode", () => {
  it("실패 0개·base 0 → 0", () => {
    expect(phaseExitCode({ base: 0, failedPhases: [] })).toBe(0);
  });

  it("실패 1개·base 0 → 1", () => {
    expect(phaseExitCode({ base: 0, failedPhases: ["uxRoles"] })).toBe(1);
  });

  it("실패 여러개·base 0 → 1", () => {
    expect(phaseExitCode({ base: 0, failedPhases: ["uxRoles", "uxPublic", "uxPartners"] })).toBe(1);
  });

  it("base 1 → 1", () => {
    expect(phaseExitCode({ base: 1, failedPhases: [] })).toBe(1);
    expect(phaseExitCode({ base: 1, failedPhases: ["ux"] })).toBe(1);
  });

  it("기본 인자 호출 검증", () => {
    expect(phaseExitCode()).toBe(0);
    expect(phaseExitCode({ base: 0 })).toBe(0);
  });
});

describe("QAF2: ux-sweep.mjs 실행 시점 연결 (summarizeUxSweep)", () => {
  it("runUxSweep가 mock browser 환경에서 ReferenceError 없이 summarize 결과 객체를 반환한다", async () => {
    const mockPage = {
      on: () => {},
      goto: async () => {},
      evaluate: async () => {},
      waitForTimeout: async () => {},
      addStyleTag: async () => {},
      locator: () => ({
        first: () => ({
          waitFor: async () => {},
          click: async () => {},
          count: async () => 0,
          page: () => mockPage,
        }),
      }),
      keyboard: { press: async () => {} },
    };

    const mockCtx = {
      newPage: async () => mockPage,
      close: async () => {},
    };

    const mockBrowser = {
      newContext: async () => mockCtx,
    };

    const result = await runUxSweep({
      browser: mockBrowser,
      base: "http://127.0.0.1:3000",
      routes: [],
    });

    expect(result).toBeDefined();
    expect(typeof result).toBe("object");
    expect(typeof result.total).toBe("number");
    expect(result.total).toBe(0);
    expect(Array.isArray(result.items)).toBe(true);
    expect(Array.isArray(result.measuredKeys)).toBe(true);
    expect(typeof result.navFail).toBe("number");
    expect(typeof result.sessionLost).toBe("number");
  });
});
