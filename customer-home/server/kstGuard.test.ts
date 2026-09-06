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
    } else if (entry.isFile() && (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx"))) {
      files.push(fullPath);
    }
  }
  return files;
}

describe("KST Guard Test", () => {
  const forbiddenRegex = /toISOString\(\)\.slice\(0,\s*10\)|toISOString\(\)\.split\(["']T["']\)|getHours\(\)|setHours\(0/;

  it("server/** 소스 파일에 KST 비준수 날짜 패턴이 0건이어야 한다", () => {
    const serverDir = path.resolve(__dirname);
    const tsFiles = scanDir(serverDir);

    const violations: { file: string; line: number; content: string }[] = [];

    for (const file of tsFiles) {
      // kstGuard.test.ts 자체는 검사 대상에서 제외
      if (file.endsWith("kstGuard.test.ts")) continue;

      const content = fs.readFileSync(file, "utf8");
      const lines = content.split("\n");
      lines.forEach((line, index) => {
        if (forbiddenRegex.test(line)) {
          violations.push({
            file: path.relative(serverDir, file).replace(/\\/g, "/"),
            line: index + 1,
            content: line.trim(),
          });
        }
      });
    }

    expect(violations).toEqual([]);
  });

  it("client/src 소스 파일의 KST 비준수 날짜 패턴이 baseline.json(kstGuardClient) 이하이어야 한다 (래칫)", () => {
    const clientDir = path.resolve(__dirname, "../client/src");
    const files = scanDir(clientDir).filter(
      (f) => !f.includes(".test.") && !f.includes(".spec.")
    );

    const violations: { file: string; line: number; content: string }[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const lines = content.split("\n");
      lines.forEach((line, index) => {
        if (forbiddenRegex.test(line)) {
          violations.push({
            file: path.relative(clientDir, file).replace(/\\/g, "/"),
            line: index + 1,
            content: line.trim(),
          });
        }
      });
    }

    const baselinePath = path.resolve(__dirname, "../scripts/harness/baseline.json");
    const baseline = JSON.parse(fs.readFileSync(baselinePath, "utf8"));
    const maxAllowed = baseline.kstGuardClient ?? 14;

    expect(violations.length).toBeLessThanOrEqual(maxAllowed);
  });
});
