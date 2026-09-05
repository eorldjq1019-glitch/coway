import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as partnersCollections from "./collections.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const customerCollectionsPath = path.join(repoRoot, "customer-home/server/db/collections.ts");
const partnersServerDir = path.join(repoRoot, "partners-recruiting/server");

describe("Collections parity between customer-home and partners-recruiting", () => {
  it("공통 컬렉션 상수(CONSULTATIONS 등)가 customer-home과 1:1로 일치해야 한다", () => {
    expect(fs.existsSync(customerCollectionsPath)).toBe(true);
    const customerContent = fs.readFileSync(customerCollectionsPath, "utf-8");

    // customer-home의 export const KEY = "VALUE" 파싱
    const matches = Array.from(customerContent.matchAll(/export\s+const\s+([A-Z0-9_]+)\s*=\s*"([^"]+)"/g));
    expect(matches.length).toBeGreaterThan(0);

    for (const [, key, value] of matches) {
      if (key in partnersCollections) {
        const partnersVal = (partnersCollections as Record<string, string>)[key];
        expect(partnersVal, `Key ${key} in partners-recruiting must match customer-home`).toBe(value);
      }
    }

    // 명시적으로 CONSULTATIONS는 consultationRequests여야 함
    expect(partnersCollections.CONSULTATIONS).toBe("consultationRequests");
  });

  it("partners-recruiting/server 디렉토리 내에 하드코딩된 collection(\" 호출이 0건이어야 한다", () => {
    function findCollectionCalls(dir: string): string[] {
      const violations: string[] = [];
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          violations.push(...findCollectionCalls(full));
        } else if (entry.isFile() && (entry.name.endsWith(".ts") || entry.name.endsWith(".js"))) {
          const content = fs.readFileSync(full, "utf-8");
          // check for collection("
          if (/collection\s*\(\s*"/.test(content)) {
            violations.push(full);
          }
        }
      }
      return violations;
    }

    const violations = findCollectionCalls(partnersServerDir);
    expect(violations, `Hardcoded collection(" calls found in: ${violations.join(", ")}`).toHaveLength(0);
  });
});
