import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

describe("AdminShell topbar background glass effect", () => {
  it("ensures light and dark topbar backgrounds have alpha >= 0.86 and backdrop-filter", () => {
    const cssPath = path.resolve(__dirname, "AdminShell.css");
    const css = fs.readFileSync(cssPath, "utf8");

    const parseAlpha = (bg: string): number => {
      const match = bg.match(/rgba\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*([\d.]+)\s*\)/);
      if (match) return parseFloat(match[1]);
      return 1.0;
    };

    // 1. Dark theme topbar background & glass
    const darkMatch = css.match(/\.admin-shell\.admin-shell-dark\s+\.admin-shell-topbar\s*\{([^}]+)\}/);
    expect(darkMatch).not.toBeNull();
    const darkBlock = darkMatch ? darkMatch[1] : "";
    const darkBgMatch = darkBlock.match(/background:\s*([^;]+);/);
    expect(darkBgMatch).not.toBeNull();
    const darkAlpha = parseAlpha(darkBgMatch?.[1] ?? "");
    expect(darkAlpha).toBeGreaterThanOrEqual(0.86);
    expect(darkBlock).toContain("backdrop-filter");

    // 2. Light theme topbar background & glass
    const lightMatch = css.match(/\.admin-shell-topbar\s*\{([^}]+)\}/);
    expect(lightMatch).not.toBeNull();
    const lightBlock = lightMatch ? lightMatch[1] : "";
    const lightBgMatch = lightBlock.match(/background:\s*([^;]+);/);
    expect(lightBgMatch).not.toBeNull();
    const lightAlpha = parseAlpha(lightBgMatch?.[1] ?? "");
    expect(lightAlpha).toBeGreaterThanOrEqual(0.86);
    expect(lightBlock).toContain("backdrop-filter");
  });
});
