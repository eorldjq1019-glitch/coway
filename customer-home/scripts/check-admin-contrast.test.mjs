import { describe, it, expect } from "vitest";
import {
  calculateContrastRatio,
  evaluateContrast,
  parseThemeVars,
} from "./check-admin-contrast.mjs";

describe("check-admin-contrast 게이트 단위 테스트", () => {
  it("흰 배경(#ffffff) 위 검정 글씨(#000000) -> 대비 21:1, 위반 아님", () => {
    const ratio = calculateContrastRatio("#000000", "#ffffff");
    expect(ratio).not.toBeNull();
    expect(ratio).toBeCloseTo(21, 0);
    expect(ratio >= 4.5).toBe(true);
  });

  it("흰 배경 위 옅은 회색(#eeeeee) -> 대비 1.2:1, 위반", () => {
    const ratio = calculateContrastRatio("#eeeeee", "#ffffff");
    expect(ratio).not.toBeNull();
    expect(ratio).toBeCloseTo(1.15, 1);
    expect(ratio < 4.5).toBe(true);
  });

  it("4.5:1 경계값 근처 판정이 맞는지 (#767676 on #ffffff = 4.54 통과, #777777 on #ffffff = 4.48 위반)", () => {
    const passRatio = calculateContrastRatio("#767676", "#ffffff");
    const failRatio = calculateContrastRatio("#777777", "#ffffff");
    expect(passRatio).not.toBeNull();
    expect(failRatio).not.toBeNull();
    expect(passRatio).toBeGreaterThanOrEqual(4.5);
    expect(failRatio).toBeLessThan(4.5);
  });

  it("baseline에 등록된 위반은 FAIL을 내지 않는다", () => {
    const mockThemes = {
      light: {
        "--admin-bg": "#ffffff",
        "--admin-card": "#ffffff",
        "--admin-text-main": "#000000",
        "--admin-text-muted": "#eeeeee", // 대비 1.15:1 위반
        "--admin-accent-text": "#000000",
        "--admin-danger-text": "#000000",
        "--admin-warning-text": "#000000",
        "--admin-success-text": "#000000",
      },
    };
    const baseline = ["light|text-muted|bg", "light|text-muted|card"];
    const { currentViolations, newViolations } = evaluateContrast(mockThemes, baseline);
    expect(currentViolations.length).toBe(2);
    expect(newViolations.length).toBe(0);
  });

  it("baseline에 없는 새 위반은 FAIL을 낸다", () => {
    const mockThemes = {
      light: {
        "--admin-bg": "#ffffff",
        "--admin-card": "#ffffff",
        "--admin-text-main": "#000000",
        "--admin-text-muted": "#eeeeee", // 대비 1.15:1 위반
        "--admin-accent-text": "#000000",
        "--admin-danger-text": "#000000",
        "--admin-warning-text": "#000000",
        "--admin-success-text": "#000000",
      },
    };
    const baseline = []; // 빈 baseline
    const { currentViolations, newViolations } = evaluateContrast(mockThemes, baseline);
    expect(currentViolations.length).toBe(2);
    expect(newViolations.length).toBe(2);
    expect(newViolations.map((v) => v.id)).toContain("light|text-muted|bg");
  });

  it("AdminShell.css 형식의 다크/그린 테마 상속 및 파싱 검증", () => {
    const sampleCss = `
      .admin-shell {
        --admin-bg: #ffffff; --admin-card: #ffffff;
        --admin-text-main: #000000; --admin-text-muted: #333333;
        --admin-accent-text: #047857; --admin-danger-text: #b91c1c;
        --admin-warning-text: #92400e; --admin-success-text: #047857;
      }
      .admin-shell.admin-shell-dark {
        --admin-bg: #0b0d0c; --admin-card: #171a19;
        --admin-text-main: #eceeed; --admin-text-muted: #a6adaa;
        --admin-accent-text: #6ee7b7; --admin-danger-text: #fca5a5;
        --admin-warning-text: #fcd34d; --admin-success-text: #6ee7b7;
      }
      .admin-shell.admin-shell-green {
        --admin-bg: #04150f; --admin-card: #071f18;
        --admin-text-main: #f0fdf4; --admin-text-muted: #94a3b8;
        --admin-accent-text: #6ee7b7; --admin-danger-text: #fca5a5;
        --admin-warning-text: #fcd34d; --admin-success-text: #6ee7b7;
      }
    `;
    const themes = parseThemeVars(sampleCss);
    expect(themes.light["--admin-bg"]).toBe("#ffffff");
    expect(themes.dark["--admin-bg"]).toBe("#0b0d0c");
    expect(themes.green["--admin-bg"]).toBe("#04150f");
    const { currentViolations } = evaluateContrast(themes, []);
    expect(currentViolations.length).toBe(0);
  });
});
