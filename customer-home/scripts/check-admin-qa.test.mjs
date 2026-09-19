import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { judgeGate } from "./check-admin-qa.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const expectedPath = path.resolve(__dirname, "../_prod_batches/ADMIN_FULL_QA_20260918/expected.json");
const expected = JSON.parse(fs.readFileSync(expectedPath, "utf8"));

function buildValidMockFacts(exp) {
  const routes = Object.fromEntries(
    Array.from({ length: 31 }, (_, i) => [`/route${i + 1}`, { pass: true, mode: "ui" }])
  );
  const uiReq = new Set([
    ...(exp?.uiRequired || []),
    ...(exp?.uiRequiredDestructive || []),
  ]);
  const allowedSkips = new Set(exp?.allowedSkips || []);
  const scenarios = {};
  for (const g of ["write-safe", "destructive", "external"]) {
    for (const id of exp?.groups?.[g] || []) {
      const isSkip = allowedSkips.has(id);
      scenarios[id] = {
        pass: true,
        mode: uiReq.has(id) ? "ui" : "api",
        ...(isSkip ? { skipped: true } : {}),
      };
    }
  }
  const total = Object.keys(scenarios).length;
  const skippedCount = Object.values(scenarios).filter((s) => s.skipped).length;
  const intCount = exp?.groups?.integration?.length || 18;
  return {
    lane: {
      emulator: "127.0.0.1:8080",
      port: 3002,
      nonce: "selftest-nonce-12345",
      startedAt: new Date().toISOString(),
    },
    routes,
    scenarios,
    summary: {
      routes: { total: 31, fail: 0 },
      scenarios: {
        total,
        pass: total - skippedCount,
        fail: 0,
        skipped: skippedCount,
      },
    },
    integration: {
      total: intCount,
      pass: intCount,
      fail: 0,
      skipped: 0,
    },
  };
}

describe("check-admin-qa gate", () => {
  it("정상 facts → PASS", () => {
    const now = Date.now();
    const facts = buildValidMockFacts(expected);
    const res = judgeGate(facts, now, expected);
    expect(res.pass).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it("8일 지난 facts → FAIL", () => {
    const now = Date.now();
    const facts = buildValidMockFacts(expected);
    facts.lane.startedAt = new Date(now - 8 * 24 * 60 * 60 * 1000).toISOString();
    const res = judgeGate(facts, now, expected);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("7일 초과"))).toBe(true);
  });

  it("write-safe id 1개 누락 → FAIL", () => {
    const now = Date.now();
    const facts = buildValidMockFacts(expected);
    const targetId = expected.groups["write-safe"][0] || "admin.registerProfile";
    delete facts.scenarios[targetId];
    facts.summary.scenarios.total -= 1;
    facts.summary.scenarios.pass -= 1;
    const res = judgeGate(facts, now, expected);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes(`missing scenario: ${targetId}`))).toBe(true);
  });

  it("integration skipped 1 → FAIL", () => {
    const now = Date.now();
    const facts = buildValidMockFacts(expected);
    facts.integration.skipped = 1;
    facts.integration.pass -= 1;
    const res = judgeGate(facts, now, expected);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("integration 결과 불일치"))).toBe(true);
  });
});
