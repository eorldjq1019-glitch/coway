import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("Tailwind Spacing and Radius Regression Tests", () => {
  const rootDir = path.resolve(__dirname, "../../..");
  const tokensCssPath = path.resolve(__dirname, "tokens.portrait.css");
  const indexCssPath = path.resolve(__dirname, "index.css");
  const distAssetsDir = path.resolve(rootDir, "partners-recruiting/dist/public/assets");

  function extractThemeBlocks(cssContent: string): string[] {
    const blocks: string[] = [];
    const regex = /@theme\s*(?:inline\s*)?\{([^}]*)\}/g;
    let match: RegExpExecArray | null = null;
    while ((match = regex.exec(cssContent)) !== null) {
      if (match[1]) {
        blocks.push(match[1]);
      }
    }
    return blocks;
  }

  it("ensures @theme blocks in tokens.portrait.css and index.css do not contain --spacing- or non-semantic radius", () => {
    const tokensContent = fs.readFileSync(tokensCssPath, "utf-8");
    const indexContent = fs.readFileSync(indexCssPath, "utf-8");

    const tokensThemeBlocks = extractThemeBlocks(tokensContent);
    const indexThemeBlocks = extractThemeBlocks(indexContent);
    const allThemeContent = [...tokensThemeBlocks, ...indexThemeBlocks].join("\n");

    // (a) @theme must have 0 occurrences of --spacing-
    expect(allThemeContent).not.toMatch(/--spacing-/);

    // (a) @theme must have 0 occurrences of --radius-(md|lg|xl|2xl|3xl)
    expect(allThemeContent).not.toMatch(/--radius-(?:md|lg|xl|2xl|2xl-2|3xl|3xl-2|3xl-3)\b/);
  });

  it("measures built CSS to verify .w-24 has width calc(var(--spacing) * 24) or 6rem, and .px-4 has padding * 4 or 1rem", () => {
    // (b) Build output must exist. If not present, fail without running vite build.
    expect(fs.existsSync(distAssetsDir)).toBe(true);

    const cssFiles = fs
      .readdirSync(distAssetsDir)
      .filter((file) => file.endsWith(".css"))
      .map((file) => path.join(distAssetsDir, file));

    expect(cssFiles.length).toBeGreaterThan(0);

    const combinedCss = cssFiles.map((f) => fs.readFileSync(f, "utf-8")).join("\n");

    // Check .w-24 width definition
    // In Tailwind v4: .w-24{width:calc(var(--spacing)*24)} or width:6rem or similar
    const w24Pattern = /\.w-24\s*\{[^}]*width:\s*(?:calc\(var\(--spacing\)\s*\*\s*24\)|6rem|96px)[^}]*\}/;
    expect(combinedCss).toMatch(w24Pattern);

    // Check .px-4 padding-left / padding-right definition
    // In Tailwind v4: .px-4{padding-inline:calc(var(--spacing)*4)} or padding-left/right: calc(...) or 1rem or 16px
    const px4Pattern = /\.px-4\s*\{[^}]*padding(?:-inline|-left|-right)?:\s*(?:calc\(var\(--spacing\)\s*\*\s*4\)|1rem|16px)[^}]*\}/;
    expect(combinedCss).toMatch(px4Pattern);
  });
});
