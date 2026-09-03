import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HOME_COMPONENTS_DIR = path.resolve(__dirname, "../components/home");

function getAllTsxFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...getAllTsxFiles(full));
    } else if (entry.isFile() && full.endsWith(".tsx") && !full.includes(".test.")) {
      results.push(full);
    }
  }
  return results;
}

// SceneImage.tsx의 투명 placeholder 1건은 명세에 따라 허용 목록에 명시
const ALLOWED_COLOR_LITERALS: Array<{ file: string; match: string }> = [
  { file: "SceneImage.tsx", match: "transparent" },
];

describe("M29: colorLiteralGuard - UI 컴포넌트 내 색상 리터럴 완전 제거 및 토큰화 검증", () => {
  it("client/src/components/home/**/*.tsx 내 색상 리터럴(#hex, oklch, rgb) 0건 강제", () => {
    const tsxFiles = getAllTsxFiles(HOME_COMPONENTS_DIR);
    expect(tsxFiles.length).toBeGreaterThan(0);

    const hexRegex = /#([0-9a-fA-F]{3,8})\b/g;
    const oklchRegex = /oklch\([^)]+\)/g;
    const rgbRegex = /rgba?\([^)]+\)/g;

    const violations: Array<{ file: string; line: number; match: string; text: string }> = [];

    for (const file of tsxFiles) {
      const fileName = path.basename(file);
      const content = fs.readFileSync(file, "utf8");
      const lines = content.split("\n");

      lines.forEach((lineText, idx) => {
        const lineNum = idx + 1;
        const checkMatch = (m: RegExpExecArray | null, rawMatch: string) => {
          const isAllowed = ALLOWED_COLOR_LITERALS.some(
            (a) => a.file === fileName && lineText.includes(a.match)
          );
          if (!isAllowed) {
            violations.push({
              file: path.relative(path.resolve(__dirname, ".."), file),
              line: lineNum,
              match: rawMatch,
              text: lineText.trim(),
            });
          }
        };

        let m: RegExpExecArray | null;
        while ((m = hexRegex.exec(lineText)) !== null) checkMatch(m, m[0]);
        while ((m = oklchRegex.exec(lineText)) !== null) checkMatch(m, m[0]);
        while ((m = rgbRegex.exec(lineText)) !== null) checkMatch(m, m[0]);
      });
    }

    expect(
      violations,
      `색상 리터럴(#hex, oklch, rgb) 발견! CSS 변수 var(--...) 토큰으로 대체해야 합니다: ${JSON.stringify(violations, null, 2)}`
    ).toEqual([]);
  });
});
