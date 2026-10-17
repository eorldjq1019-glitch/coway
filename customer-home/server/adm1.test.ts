import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findViolationsInSource } from "../scripts/check-hooks-order.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

function collectSourceFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory() && !["node_modules", "dist", ".git"].includes(ent.name)) {
      collectSourceFiles(full, out);
    } else if (
      ent.isFile() &&
      (ent.name.endsWith(".ts") || ent.name.endsWith(".tsx")) &&
      !ent.name.includes(".test.") &&
      !ent.name.endsWith(".d.ts")
    ) {
      out.push(full);
    }
  }
  return out;
}

describe("ADM1 — 관리자 화면 훅 존재 확인 분기 정리 및 훅 순서 검사", () => {
  it("client/src 의 모든 .ts/.tsx(.test. 제외) 소스에서 (trpc as any) 및 trpc optional chaining 매치 0건", () => {
    const files = collectSourceFiles(path.join(rootDir, "client/src"));
    const regex = /\(trpc(\.[A-Za-z]+)*\s+as\s+any\)|trpc(\.[A-Za-z]+)+\?\./;
    const matches: string[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const lines = content.split("\n");
      lines.forEach((line, idx) => {
        if (regex.test(line)) {
          const rel = path.relative(rootDir, file).replace(/\\/g, "/");
          matches.push(`${rel}:${idx + 1}: ${line.trim()}`);
        }
      });
    }

    expect(
      matches,
      `trpc optional chaining / (trpc as any) matches found:\n${matches.join("\n")}`
    ).toEqual([]);
  });

  it("정규식이 (trpc as any) 및 (trpc.x as any) 및 trpc.a?.b 옛 형태를 올바르게 매칭함", () => {
    const regex = /\(trpc(\.[A-Za-z]+)*\s+as\s+any\)|trpc(\.[A-Za-z]+)+\?\./;
    expect(regex.test("const x = (trpc as any).intake;")).toBe(true);
    expect(regex.test("const y = (trpc.intake as any);")).toBe(true);
    expect(regex.test("const z = trpc.intake?.getSensitiveRetentionDays;")).toBe(true);
    expect(regex.test("const safe = trpc.intake.getSensitiveRetentionDays.useQuery();")).toBe(false);
  });

  it("AdminInbox.tsx 에 role: \"president\" 문자열 없음", () => {
    const inboxPath = path.join(rootDir, "client/src/pages/AdminInbox.tsx");
    const content = fs.readFileSync(inboxPath, "utf8");
    expect(content).not.toContain('role: "president"');
  });

  it("check-hooks-order 가 const q = trpc.a?.b?.useQuery ? trpc.a.b.useQuery() : null 을 위반으로 잡음", () => {
    const code = `
      function TestHookCheck() {
        const q = trpc.a?.b?.useQuery ? trpc.a.b.useQuery() : null;
        return <div>{q}</div>;
      }
    `;
    const violations = findViolationsInSource(code, "TestHookCheck.tsx");
    expect(violations.length).toBeGreaterThan(0);
    expect(violations.some((v: any) => v.hook === "useQuery" && v.kind === "conditional")).toBe(true);
  });
});
