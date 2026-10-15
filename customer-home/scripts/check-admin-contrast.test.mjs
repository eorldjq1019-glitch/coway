import { describe, it, expect } from "vitest";
import {
  calculateContrastRatio,
  evaluateContrast,
  parseThemeVars,
} from "./check-admin-contrast.mjs";
import { evaluateCssContent } from "./adminContrast/cssScanner.mjs";
import { evaluateTsxContent } from "./adminContrast/tsxScanner.mjs";

describe("check-admin-contrast 게이트 단위 테스트", () => {
  const standardThemes = {
    light: {
      "--admin-bg": "#f6f7f5",
      "--admin-card": "#ffffff",
      "--admin-text-main": "#1c2a22",
      "--admin-text-muted": "#5b6b60",
      "--admin-accent": "#10b981",
      "--admin-accent-text": "#047857",
      "--admin-danger-text": "#b91c1c",
      "--admin-warning-text": "#92400e",
      "--admin-success-text": "#047857",
    },
    dark: {
      "--admin-bg": "#0b0d0c",
      "--admin-card": "#171a19",
      "--admin-text-main": "#eceeed",
      "--admin-text-muted": "#a6adaa",
      "--admin-accent": "#10b981",
      "--admin-accent-text": "#6ee7b7",
      "--admin-danger-text": "#fca5a5",
      "--admin-warning-text": "#fcd34d",
      "--admin-success-text": "#6ee7b7",
    },
    green: {
      "--admin-bg": "#04150f",
      "--admin-card": "#071f18",
      "--admin-text-main": "#f0fdf4",
      "--admin-text-muted": "#94a3b8",
      "--admin-accent": "#10b981",
      "--admin-accent-text": "#6ee7b7",
      "--admin-danger-text": "#fca5a5",
      "--admin-warning-text": "#fcd34d",
      "--admin-success-text": "#6ee7b7",
    },
  };

  it("1. 검정 글씨 + 검정 배경 -> 위반으로 잡힌다", () => {
    const ratio = calculateContrastRatio("#000000", "#000000");
    expect(ratio).not.toBeNull();
    expect(ratio).toBe(1);

    const css = `.bad-black { color: #000000; background: #000000; }`;
    const { currentViolations } = evaluateContrast(standardThemes, [], { cssContent: css });
    expect(currentViolations.some((v) => v.fg === "#000000" && v.bg === "#000000")).toBe(true);
  });

  it("2. var(--admin-text-main) 글씨 + 하드코딩 밝은 배경 -> 다크 테마에서 위반으로 잡힌다", () => {
    const css = `.pattern-a-box { color: var(--admin-text-main); background: #faf8f5; }`;
    const { currentViolations } = evaluateContrast(standardThemes, [], { cssContent: css });

    const darkViolation = currentViolations.find((v) => v.theme === "dark" && v.selector === ".pattern-a-box");
    expect(darkViolation).toBeDefined();
    expect(darkViolation?.ratio).toBeLessThan(3.0);

    const greenViolation = currentViolations.find((v) => v.theme === "green" && v.selector === ".pattern-a-box");
    expect(greenViolation).toBeDefined();
    expect(greenViolation?.ratio).toBeLessThan(3.0);

    // 라이트에서는 어두운 글자(#1c2a22) on 밝은 배경(#faf8f5)이므로 통과
    const lightViolation = currentViolations.find((v) => v.theme === "light" && v.selector === ".pattern-a-box");
    expect(lightViolation).toBeUndefined();
  });

  it("3. 인라인 style={{color:\"#fff\", background:\"#6ee7b7\"}} -> 위반으로 잡힌다", () => {
    const tsx = `<button style={{ color: "#fff", background: "#6ee7b7" }}>버튼</button>`;
    const { currentViolations } = evaluateContrast(standardThemes, [], { tsxContent: tsx });
    const v = currentViolations.find((item) => item.fg === "#ffffff" && item.bg === "#6ee7b7");
    expect(v).toBeDefined();
    expect(v?.ratio).toBeLessThan(3.0);
  });

  it("4. 4.5를 넘는 정상 조합 -> 통과", () => {
    const passRatio = calculateContrastRatio("#000000", "#ffffff");
    expect(passRatio).not.toBeNull();
    expect(passRatio).toBeGreaterThanOrEqual(4.5);

    const css = `.good-box { color: #000000; background: #ffffff; }`;
    const { currentViolations } = evaluateContrast(standardThemes, [], { cssContent: css });
    expect(currentViolations.some((v) => v.selector === ".good-box")).toBe(false);
  });

  it("5. rgba() 배경 -> 위반이 아니라 skipped", () => {
    const css = `.semi-trans { color: #ffffff; background: rgba(0, 0, 0, 0.5); }`;
    const { currentViolations, skipped } = evaluateContrast(standardThemes, [], { cssContent: css });
    expect(currentViolations.some((v) => v.selector === ".semi-trans")).toBe(false);
    expect(skipped.some((s) => s.reason?.includes("rgba"))).toBe(true);
  });

  it("baseline에 등록된 위반은 newViolations에 포함되지 않는다", () => {
    const mockThemes = {
      light: {
        "--admin-bg": "#ffffff",
        "--admin-card": "#ffffff",
        "--admin-text-main": "#000000",
        "--admin-text-muted": "#777777", // 대비 4.48:1 (3.0 이상 4.5 미만)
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

  it("AdminShell.css 테마 파싱 검증", () => {
    const sampleCss = `
      .admin-shell {
        --admin-bg: #f6f7f5; --admin-card: #ffffff;
        --admin-text-main: #1c2a22; --admin-text-muted: #5b6b60;
        --admin-accent: #10b981; --admin-accent-text: #047857;
        --admin-on-accent: #071f18;
      }
      .admin-shell.admin-shell-dark {
        --admin-bg: #0b0d0c; --admin-card: #171a19;
        --admin-text-main: #eceeed; --admin-text-muted: #a6adaa;
        --admin-accent: #10b981; --admin-accent-text: #6ee7b7;
        --admin-on-accent: #0b0d0c;
      }
      .admin-shell.admin-shell-green {
        --admin-bg: #04150f; --admin-card: #071f18;
        --admin-text-main: #f0fdf4; --admin-text-muted: #94a3b8;
        --admin-accent: #10b981; --admin-accent-text: #6ee7b7;
        --admin-on-accent: #04150f;
      }
    `;
    const themes = parseThemeVars(sampleCss);
    expect(themes.light["--admin-bg"]).toBe("#f6f7f5");
    expect(themes.dark["--admin-bg"]).toBe("#0b0d0c");
    expect(themes.green["--admin-bg"]).toBe("#04150f");
    expect(themes.light["--admin-on-accent"]).toBe("#071f18");
  });

  it("같은 파일에서 같은 색 조합이 두 줄이면 위반 1건에 lines 2개가 수집된다", () => {
    const tsx = `<div style={{ color: "#fff", background: "#6ee7b7" }}>하나</div>\n<div style={{ color: "#fff", background: "#6ee7b7" }}>둘</div>`;
    const { currentViolations } = evaluateContrast(standardThemes, [], {
      tsxContent: tsx,
      filePath: "mock/SameColor.tsx",
    });
    const lightViolations = currentViolations.filter(
      (v) => v.theme === "light" && v.fg === "#ffffff" && v.bg === "#6ee7b7"
    );
    expect(lightViolations.length).toBe(1);
    expect(lightViolations[0].id).toBe("mock/SameColor.tsx::light::#ffffff-on-#6ee7b7");
    expect(lightViolations[0].line).toBe(1);
    expect(lightViolations[0].lines).toEqual([1, 2]);
  });

  it("깨뜨려 확인: 베이스라인에 없는 신규 색 조합 TSX는 newViolations에 1건으로 잡힌다", () => {
    const tsx = `<span style={{ color: "#ffff00", background: "#ffffff" }}>신규 위반</span>`;
    const baseline = ["mock/NewViolation.tsx::light::#000000-on-#000000"];
    const { currentViolations, newViolations } = evaluateContrast(standardThemes, baseline, {
      tsxContent: tsx,
      filePath: "mock/NewViolation.tsx",
    });
    const lightNew = newViolations.filter(
      (v) => v.theme === "light" && v.fg === "#ffff00" && v.bg === "#ffffff"
    );
    expect(lightNew.length).toBe(1);
    expect(lightNew[0].id).toBe("mock/NewViolation.tsx::light::#ffff00-on-#ffffff");
    expect(lightNew[0].lines).toEqual([1]);

    const baselineWithNew = ["mock/NewViolation.tsx::light::#ffff00-on-#ffffff"];
    const resWithBaseline = evaluateContrast(standardThemes, baselineWithNew, {
      tsxContent: tsx,
      filePath: "mock/NewViolation.tsx",
    });
    const lightSuppressed = resWithBaseline.newViolations.filter(
      (v) => v.theme === "light" && v.fg === "#ffff00" && v.bg === "#ffffff"
    );
    expect(lightSuppressed.length).toBe(0);
  });

  it(":root 토큰 파싱 및 .admin-shell 덮어쓰기 검증", () => {
    const sampleCss = `:root{--admin-bg:#111111;--admin-text-main:#eeeeee;} .admin-shell{--admin-bg:#222222;} .admin-shell.admin-shell-dark{--admin-bg:#000000;}`;
    const themes = parseThemeVars(sampleCss);
    expect(themes.light["--admin-bg"]).toBe("#222222");
    expect(themes.light["--admin-text-main"]).toBe("#eeeeee");
    expect(themes.dark["--admin-bg"]).toBe("#000000");
    expect(themes.dark["--admin-text-main"]).toBe("#eeeeee");
  });

  it("green 블록 없는 CSS -> 반환 키가 정확히 light·dark", () => {
    const sampleCss = `
      .admin-shell { --admin-bg: #f6f6f6; }
      .admin-shell.admin-shell-dark { --admin-bg: #0b0b0b; }
    `;
    const themes = parseThemeVars(sampleCss);
    expect(Object.keys(themes)).toEqual(["light", "dark"]);
  });

  it("themes에 light·dark만 넘기면 위반 목록에 theme 'green'이 0건 (evaluateCssContent와 evaluateTsxContent 둘 다)", () => {
    const twoThemes = {
      light: {
        "--admin-bg": "#ffffff",
        "--admin-card": "#ffffff",
        "--admin-text-main": "#111111",
      },
      dark: {
        "--admin-bg": "#000000",
        "--admin-card": "#171717",
        "--admin-text-main": "#f0f0f0",
      },
    };
    const css = `
      .bad-box { color: #ffff00; background: #ffffff; }
      .admin-shell-green .green-box { color: #ffff00; background: #ffffff; }
    `;
    const cssRes = evaluateCssContent(css, "mock/test.css", twoThemes);
    const cssGreenViolations = cssRes.violations.filter((v) => v.theme === "green");
    expect(cssGreenViolations.length).toBe(0);

    const tsx = `<div style={{ color: "#ffff00", background: "#ffffff" }}>신규 위반</div>`;
    const tsxRes = evaluateTsxContent(tsx, "mock/test.tsx", twoThemes);
    const tsxGreenViolations = tsxRes.violations.filter((v) => v.theme === "green");
    expect(tsxGreenViolations.length).toBe(0);
  });
});
