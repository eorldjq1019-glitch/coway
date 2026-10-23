import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { appRouter } from "./routers.js";

function stripComments(content: string): string {
  return content
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\r\n]*/g, "");
}

function collectFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full));
    } else if (/\.(ts|tsx|mjs)$/.test(entry.name) && !entry.name.includes(".test.") && !entry.name.includes(".spec.")) {
      results.push(full);
    }
  }
  return results;
}

function countOccurrences(code: string, p: string): number {
  const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(
    `(?:(?:\\btrpc\\.|\\butils\\.client\\.|\\butils\\.|/api/trpc/)${escaped}(?![A-Za-z0-9_])|["'\`]${escaped}["'\`])`,
    "g"
  );
  const matches = code.match(regex);
  return matches ? matches.length : 0;
}

describe("PL-B9: 미사용 프로시저 전수 조사 및 검증", () => {
  const customerHomeDir = path.resolve(__dirname, "..");
  const clientDir = path.join(customerHomeDir, "client/src");
  const adminQaDir = path.join(customerHomeDir, "scripts/admin-qa");

  const clientFiles = collectFiles(clientDir);
  const adminQaFiles = collectFiles(adminQaDir);

  const clientCode = clientFiles.map((f) => stripComments(fs.readFileSync(f, "utf8"))).join("\n");
  const adminQaCode = adminQaFiles.map((f) => stripComments(fs.readFileSync(f, "utf8"))).join("\n");

  const procedures = (appRouter as any)._def.procedures as Record<string, any>;
  const procedureKeys = Object.keys(procedures).sort();

  it("appRouter 프로시저 목록 정적 단언을 만족해야 한다", () => {
    expect(procedureKeys.length).toBeGreaterThan(100);
    expect(procedureKeys.some((k) => k.startsWith("system."))).toBe(true);
    expect(procedureKeys).toContain("pricingRules.specialCodes.list");
    expect(procedureKeys).not.toContain("leadTimeline.addActivity");
  });

  it("client 및 admin-qa 호출 카운팅 벤치마크 단언을 만족해야 한다", () => {
    const specialCodeClientCount = countOccurrences(clientCode, "pricingRules.validateSpecialCode");
    expect(specialCodeClientCount).toBeGreaterThanOrEqual(1);

    const adminMeAdminQaCount = countOccurrences(adminQaCode, "admin.me");
    expect(adminMeAdminQaCount).toBeGreaterThanOrEqual(1);
  });

  it("WRITE_UNUSED=1 환경변수가 주어지면 _prod_batches/UNUSED_PROCEDURES_20261023.md 파일을 작성한다", () => {
    if (process.env.WRITE_UNUSED !== "1") {
      return;
    }

    const repoRoot = fs.existsSync(path.resolve(customerHomeDir, "../_prod_batches"))
      ? path.resolve(customerHomeDir, "..")
      : customerHomeDir;
    const mdPath = path.join(repoRoot, "_prod_batches/UNUSED_PROCEDURES_20261023.md");

    const lines: string[] = [
      "# 미사용 프로시저 전수 조사표 (2026-10-23)",
      "",
      "| 경로 | 종류 | client 호출 수 | admin-qa 호출 수 | 비고 |",
      "|---|---|---|---|---|",
    ];

    for (const key of procedureKeys) {
      const proc = procedures[key];
      const type = proc?._def?.type || (proc?._def?.query ? "query" : proc?._def?.mutation ? "mutation" : "unknown");
      const clientCount = countOccurrences(clientCode, key);
      const adminQaCount = countOccurrences(adminQaCode, key);
      const note = clientCount === 0 && adminQaCount === 0 ? "미사용 후보" : "";
      lines.push(`| ${key} | ${type} | ${clientCount} | ${adminQaCount} | ${note} |`);
    }

    fs.writeFileSync(mdPath, lines.join("\n") + "\n", "utf8");
    expect(fs.existsSync(mdPath)).toBe(true);
  });
});
