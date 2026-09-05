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
  it("공통 컬렉션 상수는 1:1로 일치하고, customer-home 파일에 없는 키는 customer-home 코드베이스의 collection 리터럴과 일치해야 한다", () => {
    expect(fs.existsSync(customerCollectionsPath)).toBe(true);
    const customerContent = fs.readFileSync(customerCollectionsPath, "utf-8");

    // customer-home의 export const KEY = "VALUE" 파싱
    const matches = Array.from(customerContent.matchAll(/export\s+const\s+([A-Z0-9_]+)\s*=\s*"([^"]+)"/g));
    expect(matches.length).toBeGreaterThan(0);
    const customerMatches = new Map(matches.map(([, key, value]) => [key, value]));

    // 1. 공통 키 전체 검증
    for (const [key, value] of customerMatches) {
      if (key in partnersCollections) {
        const partnersVal = (partnersCollections as Record<string, string>)[key];
        expect(partnersVal, `Key ${key} in partners-recruiting must match customer-home`).toBe(value);
      }
    }

    // 2. customer-home/server 내 collection("...") 리터럴 수집 후 비교
    const customerServerDir = path.join(repoRoot, "customer-home/server");
    const customerCollectionLiterals = new Set<string>();
    function collectLiterals(dir: string) {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, ent.name);
        if (ent.isDirectory() && ent.name !== "node_modules" && ent.name !== "dist") {
          collectLiterals(full);
        } else if (ent.isFile() && (ent.name.endsWith(".ts") || ent.name.endsWith(".js"))) {
          const text = fs.readFileSync(full, "utf-8");
          for (const m of text.matchAll(/collection\(\s*["']([^"']+)["']\s*\)/g)) {
            customerCollectionLiterals.add(m[1]);
          }
        }
      }
    }
    collectLiterals(customerServerDir);

    let matchedCount = 0;
    for (const [key, value] of Object.entries(partnersCollections)) {
      if (typeof value !== "string" || key === "ADMIN_PARTNER_LEADS_PATH") continue;
      if (customerMatches.has(key)) {
        expect(value).toBe(customerMatches.get(key));
        matchedCount++;
      } else if (customerCollectionLiterals.has(value)) {
        expect(customerCollectionLiterals.has(value)).toBe(true);
        matchedCount++;
      }
    }
    expect(matchedCount).toBeGreaterThanOrEqual(15);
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
