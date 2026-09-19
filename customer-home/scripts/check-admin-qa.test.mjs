import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { judgeGate, createValidMockFacts } from "./check-admin-qa.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const expectedPath = path.resolve(__dirname, "../_prod_batches/ADMIN_FULL_QA_20260918/expected.json");
const expected = JSON.parse(fs.readFileSync(expectedPath, "utf8"));

describe("check-admin-qa gate", () => {
  it("정상 facts → PASS", () => {
    const now = Date.now();
    const facts = createValidMockFacts(expected);
    const res = judgeGate(facts, now, expected);
    expect(res.pass).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it("8일 지난 facts → FAIL", () => {
    const now = Date.now();
    const facts = createValidMockFacts(expected);
    facts.lane.startedAt = new Date(now - 8 * 24 * 60 * 60 * 1000).toISOString();
    const res = judgeGate(facts, now, expected);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("7일 초과"))).toBe(true);
  });

  it("write-safe id 1개 누락 → FAIL", () => {
    const now = Date.now();
    const facts = createValidMockFacts(expected);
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
    const facts = createValidMockFacts(expected);
    facts.integration.skipped = 1;
    facts.integration.pass -= 1;
    const res = judgeGate(facts, now, expected);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("integration 결과 불일치"))).toBe(true);
  });
});
