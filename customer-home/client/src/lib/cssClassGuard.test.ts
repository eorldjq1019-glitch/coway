import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HOME_DIR = path.resolve(__dirname, "../components/home");
const INDEX_CSS_PATH = path.resolve(__dirname, "../index.css");

function getAllFiles(dir: string, ext: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...getAllFiles(full, ext));
    } else if (entry.isFile() && full.endsWith(ext)) {
      results.push(full);
    }
  }
  return results;
}

function extractCssClassNames(cssContent: string): Set<string> {
  const classes = new Set<string>();
  const matches = cssContent.matchAll(/\.([a-zA-Z0-9_\-]+)/g);
  for (const match of matches) {
    if (match[1]) classes.add(match[1]);
  }
  return classes;
}

describe("M28b: CSS 클래스 가드 - 커스텀 클래스 정의 누락 회귀 방지 검증 (cssClassGuard.test.ts)", () => {
  it("client/src/components/home 내 커스텀 클래스(housing-|floorplan-|capsule-|showroom-|pet-)가 CSS에 100% 정의되어 있어야 한다", () => {
    const tsxFiles = getAllFiles(HOME_DIR, ".tsx").filter((f) => !f.includes(".test."));
    const cssFiles = getAllFiles(HOME_DIR, ".css");
    if (fs.existsSync(INDEX_CSS_PATH)) {
      cssFiles.push(INDEX_CSS_PATH);
    }

    const definedClasses = new Set<string>();
    for (const cssFile of cssFiles) {
      const content = fs.readFileSync(cssFile, "utf-8");
      for (const cls of extractCssClassNames(content)) {
        definedClasses.add(cls);
      }
    }

    const targetPrefixes = ["housing-", "floorplan-", "capsule-", "showroom-", "pet-"];
    const missingUsages: Array<{ file: string; className: string }> = [];

    for (const tsxFile of tsxFiles) {
      const content = fs.readFileSync(tsxFile, "utf-8");
      // Match className="..." or className={`...`}
      const classAttrMatches = content.matchAll(/className=(?:\{`([^`]+)`\}|["']([^"']+)["'])/g);

      for (const m of classAttrMatches) {
        const rawString = m[1] || m[2] || "";
        const tokens = rawString.split(/\s+/);

        for (const token of tokens) {
          const clean = token.replace(/[\$\{\}\:\?\(\)\'\"\,]/g, "").trim();
          if (targetPrefixes.some((prefix) => clean.startsWith(prefix))) {
            if (!definedClasses.has(clean)) {
              missingUsages.push({
                file: path.relative(path.resolve(__dirname, ".."), tsxFile),
                className: clean,
              });
            }
          }
        }
      }
    }

    expect(missingUsages, `정의 누락된 커스텀 클래스 발견: ${JSON.stringify(missingUsages, null, 2)}`).toEqual([]);
  });
});
