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

  it("M33b / COWAY_LIGHT_DEFAULT: HousingSelectionScreen.tsx에 data-theme=\"showroom\" 속성이 제거되어 기본 라이트가 유지되어야 한다", () => {
    const tsxPath = path.resolve(__dirname, "../components/home/1an/HousingSelectionScreen.tsx");
    const tsxContent = fs.readFileSync(tsxPath, "utf-8");
    expect(tsxContent.includes('data-theme="showroom"')).toBe(false);
  });

  it("M33b: HousingSelectionScreen.css에 하드코딩 글자색 패턴(f2f7f4|a7f3d0 등)이 직접 쓰이지 않고 토큰화되어야 한다", () => {
    const cssPath = path.resolve(__dirname, "../components/home/1an/HousingSelectionScreen.css");
    const cssContent = fs.readFileSync(cssPath, "utf-8");
    const rawHexColorPattern = /color:\s*#(fff|f2f7f4|ecfdf5|a7f3d0|d1fae5|6ee7b7)\b/i;
    const matches = cssContent.match(rawHexColorPattern);
    expect(matches).toBeNull();
  });

  it("M39: 쇼룸 컨테이너 3종 CSS(HybridShowroom1An.css, ShowroomFloorplanView.css, ShowroomRealsceneView.css)에 100dvh fallback이 선언되어 있어야 한다", () => {
    const files = [
      "../components/home/1an/HybridShowroom1An.css",
      "../components/home/1an/ShowroomFloorplanView.css",
      "../components/home/1an/ShowroomRealsceneView.css",
    ];
    for (const rel of files) {
      const filePath = path.resolve(__dirname, rel);
      const content = fs.readFileSync(filePath, "utf-8");
      expect(content, `${rel}에 100vh 선언 필요`).toContain("100vh");
      expect(content, `${rel}에 100dvh 선언 필요`).toContain("100dvh");
    }
  });

  it("M39b: 쇼룸 main 뒤에 SiteFooter 렌더", () => {
    const homePath = path.resolve(__dirname, "../pages/Home.tsx");
    const homeContent = fs.readFileSync(homePath, "utf-8");
    expect(homeContent).toContain("SiteFooter");
    const showroomSection = homeContent.slice(homeContent.indexOf("hybrid-1an-tour"));
    expect(showroomSection).toContain("<SiteFooter");
  });

  it("HOTFIX8-C: index.css 및 index.html에 fonts.googleapis.com이 0건이어야 한다", () => {
    const indexCss = fs.readFileSync(INDEX_CSS_PATH, "utf-8");
    const indexHtml = fs.readFileSync(path.resolve(__dirname, "../../index.html"), "utf-8");
    expect(indexCss).not.toContain("fonts.googleapis.com");
    expect(indexHtml).not.toContain("fonts.googleapis.com");
  });

  it("COWAY_LIGHT_DEFAULT: index.css에 다크 강제 블록이 없고 .home-tour에 background: var(--foreground)가 없다", () => {
    const indexCss = fs.readFileSync(INDEX_CSS_PATH, "utf-8");
    const hasForcedDarkBlock =
      indexCss.includes('[data-theme="showroom"]') ||
      indexCss.includes(".hybrid-1an-tour");
    expect(hasForcedDarkBlock).toBe(false);

    const homeTourMatch = indexCss.match(/\.home-tour\s*\{([^}]+)\}/);
    expect(homeTourMatch).not.toBeNull();
    const homeTourBody = homeTourMatch ? homeTourMatch[1] : "";
    expect(homeTourBody).not.toContain("background: var(--foreground)");
  });
});


