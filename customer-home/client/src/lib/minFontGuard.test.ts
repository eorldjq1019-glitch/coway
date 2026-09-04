import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_SRC = path.resolve(__dirname, "..");

const allowlistPath = path.resolve(__dirname, "minFontGuard.allow.json");
const allowlist: Set<string> = new Set(
  fs.existsSync(allowlistPath) ? JSON.parse(fs.readFileSync(allowlistPath, "utf-8")) : []
);

function getCustomerFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(CLIENT_SRC, full).replace(/\\/g, "/");

    // Exclude ui components and explicit allowlist from minFontGuard.allow.json
    if (rel.startsWith("components/ui/") || allowlist.has(rel)) {
      continue;
    }

    if (entry.isDirectory()) {
      results.push(...getCustomerFiles(full));
    } else if (entry.isFile()) {
      if (
        (full.endsWith(".tsx") || full.endsWith(".ts") || full.endsWith(".css")) &&
        !full.includes(".test.")
      ) {
        results.push(full);
      }
    }
  }
  return results;
}

describe("M35d: minFontGuard - 고객 화면 최소 폰트 11px 준수 검증", () => {
  it("고객 화면 컴포넌트/스타일 내 sub-11px(8px, 9px, 10px) 폰트 0건 강제", () => {
    const files = getCustomerFiles(CLIENT_SRC);
    expect(files.length).toBeGreaterThan(0);

    const sub11Regex = /(?:text-\[(?:7|8|9|10)px\]|font-size:\s*(?:7|8|9|10)px|font:\s*[0-9]+\s*(?:7|8|9|10)px)/;
    const violations: Array<{ file: string; line: number; text: string }> = [];

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const lines = content.split("\n");

      lines.forEach((lineText, idx) => {
        if (sub11Regex.test(lineText)) {
          violations.push({
            file: path.relative(CLIENT_SRC, file).replace(/\\/g, "/"),
            line: idx + 1,
            text: lineText.trim(),
          });
        }
      });
    }

    expect(
      violations,
      `고객 화면 내 8px~10px 폰트 발견! 최소 폰트 규칙(캡션 11px, 본문 12px 이상)을 준수해야 합니다: ${JSON.stringify(violations, null, 2)}`
    ).toEqual([]);
  });
});
