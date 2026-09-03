import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { CONSULTATIONS, ACTIVITIES } from "./db/collections.js";

describe("상담 컬렉션 일원화 무결성 테스트 (A1)", () => {
  it("CONSULTATIONS 상수가 consultationRequests 정본을 가리켜야 한다", () => {
    expect(CONSULTATIONS).toBe("consultationRequests");
    expect(ACTIVITIES).toBe("activities");
  });

  it("server/ 디렉토리 내 TypeScript 소스 파일에 collection('consultations') 리터럴이 0건이어야 한다", () => {
    const serverDir = path.resolve(__dirname);
    const violations: string[] = [];

    function scan(dir: string) {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const ent of entries) {
        const full = path.join(dir, ent.name);
        if (ent.isDirectory() && !["node_modules", "dist"].includes(ent.name)) {
          scan(full);
        } else if (ent.isFile() && ent.name.endsWith(".ts") && !ent.name.includes(".test.")) {
          if (ent.name === "collections.ts") continue;
          const content = fs.readFileSync(full, "utf8");
          if (/collection\(\s*["']consultations["']\s*\)/.test(content)) {
            violations.push(path.relative(serverDir, full).replace(/\\/g, "/"));
          }
        }
      }
    }

    scan(serverDir);
    expect(violations).toEqual([]);
  });
});
