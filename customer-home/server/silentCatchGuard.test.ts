import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function scanDir(dir: string): string[] {
  let files: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(scanDir(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts")) {
      files.push(fullPath);
    }
  }
  return files;
}

describe("M46b: Silent Catch Guard Test", () => {
  it("server/** 소스 파일에 무음 catch 패턴이 0건이어야 한다", () => {
    const serverDir = path.resolve(__dirname);
    const tsFiles = scanDir(serverDir);
    const forbiddenRegexes = [
      /catch\s*(?:\([^)]*\))?\s*\{\s*\}/,
      /\.catch\(\s*(?:\([^)]*\)|[a-zA-Z0-9_]+)?\s*=>\s*\{\s*\}\s*\)/,
    ];

    const violations: { file: string; line: number; content: string }[] = [];

    for (const file of tsFiles) {
      const content = fs.readFileSync(file, "utf8");
      const lines = content.split("\n");
      lines.forEach((line, index) => {
        for (const regex of forbiddenRegexes) {
          if (regex.test(line)) {
            violations.push({
              file: path.relative(serverDir, file),
              line: index + 1,
              content: line.trim(),
            });
            break;
          }
        }
      });
    }

    expect(violations).toEqual([]);
  });
});
