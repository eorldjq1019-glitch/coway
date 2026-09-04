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
    } else if (entry.isFile() && (entry.name.endsWith(".ts") || entry.name.endsWith(".js"))) {
      files.push(fullPath);
    }
  }
  return files;
}

describe("Server envGuard test", () => {
  it("server/** 소스 파일에 process.env 직접 참조가 0건이어야 한다 (env.ts 및 테스트 파일 제외)", () => {
    const serverDir = path.resolve(__dirname);
    const files = scanDir(serverDir);

    const violations: { file: string; line: number; content: string }[] = [];

    for (const file of files) {
      if (file.endsWith(".test.ts") || file.endsWith(".spec.ts")) continue;
      if (file.endsWith(path.join("_core", "env.ts")) || file.endsWith("_core/env.ts")) continue;

      const content = fs.readFileSync(file, "utf8");
      const lines = content.split("\n");
      lines.forEach((line, index) => {
        if (line.includes("process.env.")) {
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
