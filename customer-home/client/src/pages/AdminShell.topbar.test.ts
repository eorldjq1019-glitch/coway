import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

describe("AdminShell topbar background opacity", () => {
  it("ensures light and dark topbar backgrounds are fully opaque without rgba transparency", () => {
    const cssPath = path.resolve(__dirname, "AdminShell.css");
    const css = fs.readFileSync(cssPath, "utf8");

    // 1. Dark theme topbar background
    const darkMatch = css.match(/\.admin-shell\.admin-shell-dark\s+\.admin-shell-topbar\s*\{([^}]+)\}/);
    expect(darkMatch).not.toBeNull();
    const darkBlock = darkMatch ? darkMatch[1] : "";
    const darkBgMatch = darkBlock.match(/background:\s*([^;]+);/);
    expect(darkBgMatch).not.toBeNull();
    expect(darkBgMatch?.[1]).not.toContain("rgba(");

    // 2. Light theme topbar background
    const lightMatch = css.match(/\.admin-shell-topbar\s*\{([^}]+)\}/);
    expect(lightMatch).not.toBeNull();
    const lightBlock = lightMatch ? lightMatch[1] : "";
    const lightBgMatch = lightBlock.match(/background:\s*([^;]+);/);
    expect(lightBgMatch).not.toBeNull();
    expect(lightBgMatch?.[1]).not.toContain("rgba(");
  });
});
