import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

function scanDir(dir: string): string[] {
  let files: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(scanDir(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".ts")) {
      files.push(fullPath);
    }
  }
  return files;
}

describe("KST Guard Test", () => {
  it("server/** 소스 파일에 KST 비준수 날짜 패턴이 0건이어야 한다", () => {
    const serverDir = path.resolve(__dirname);
    const tsFiles = scanDir(serverDir);
    const forbiddenRegex = /toISOString\(\)\.slice\(0,\s*10\)|toISOString\(\)\.split\(["']T["']\)|getHours\(\)|setHours\(0/;

    const violations: { file: string; line: number; content: string }[] = [];

    for (const file of tsFiles) {
      // kstGuard.test.ts 자체는 검사 대상에서 제외
      if (file.endsWith("kstGuard.test.ts")) continue;

      const content = fs.readFileSync(file, "utf8");
      const lines = content.split("\n");
      lines.forEach((line, index) => {
        if (forbiddenRegex.test(line)) {
          violations.push({
            file: path.relative(serverDir, file),
            line: index + 1,
            content: line.trim(),
          });
        }
      });
    }

    expect(violations).toEqual([]);
  });
});
