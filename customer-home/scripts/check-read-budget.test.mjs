import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { judgeReadBudget, initBudget, updateBaseline, TIME_CACHED_TOTAL_CAP, TIME_CACHED_CAPS } from "./check-read-budget.mjs";
import { currentHead } from "./qa-commit.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, "..");

describe("check-read-budget", () => {
  let tempDir;
  let headCommit;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "check-read-budget-test-"));
    headCommit = currentHead(baseDir);
  });

  afterEach(() => {
    try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
  });

  it("fails with empty budget file", () => {
    const facts = { lane: { commit: headCommit }, ux: { reads: { "/admin": { total: 10, byCollection: {} } } } };
    const res = judgeReadBudget(facts, {}, baseDir);
    expect(res.pass).toBe(false);
    expect(res.errors).toContain("예산 미설정 — 첫 측정 후 --init 으로 생성");
  });

  it("fails when facts has no reads", () => {
    const facts = { lane: { commit: headCommit }, ux: {} };
    const res = judgeReadBudget(facts, { "/admin": 50 }, baseDir);
    expect(res.pass).toBe(false);
    expect(res.errors).toContain("화면별 읽기 수(facts.ux.reads) 결과 없음");
  });

  it("fails when read count exceeds budget", () => {
    const facts = {
      lane: { commit: headCommit },
      ux: { reads: { "/admin": { total: 300, byCollection: { consultationRequests: 300 } }, "/admin/customers": { total: 15, byCollection: {} } } },
    };
    const res = judgeReadBudget(facts, { "/admin": 100, "/admin/customers": 20 }, baseDir);
    expect(res.pass).toBe(false);
    expect(res.errors).toContain("화면 /admin 읽기 300건 > 예산 100(허용 115)");
  });

  it("passes when read count is within budget", () => {
    const facts = {
      lane: { commit: headCommit },
      ux: { reads: { "/admin": { total: 80, byCollection: {} }, "/admin/customers": { total: 15, byCollection: {} } } },
    };
    const res = judgeReadBudget(facts, { "/admin": 100, "/admin/customers": 20 }, baseDir);
    expect(res.pass).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it("allows up to 15% tolerance over budget", () => {
    const makeFacts = (reads) => ({ lane: { commit: headCommit }, ux: { reads } });
    expect(judgeReadBudget(makeFacts({ "/admin": 115 }), { "/admin": 100 }, baseDir).pass).toBe(true);
    const f116 = judgeReadBudget(makeFacts({ "/admin": 116 }), { "/admin": 100 }, baseDir);
    expect(f116.pass).toBe(false);
    expect(f116.errors).toContain("화면 /admin 읽기 116건 > 예산 100(허용 115)");
    const f220 = judgeReadBudget(makeFacts({ "/admin": 220 }), { "/admin": 14 }, baseDir);
    expect(f220.pass).toBe(false);
    expect(f220.errors).toContain("화면 /admin 읽기 220건 > 예산 14(허용 17)");
    const fZero = judgeReadBudget(makeFacts({ "/admin": 1 }), { "/admin": 0 }, baseDir);
    expect(fZero.pass).toBe(false);
    expect(fZero.errors).toContain("화면 /admin 읽기 1건 > 예산 0(허용 0)");
  });

  it("fails when path is missing from budget", () => {
    const facts = {
      lane: { commit: headCommit },
      ux: { reads: { "/admin": { total: 50, byCollection: {} }, "/admin/new-route": { total: 5, byCollection: {} } } },
    };
    const res = judgeReadBudget(facts, { "/admin": 100 }, baseDir);
    expect(res.pass).toBe(false);
    expect(res.errors).toContain("예산 파일에 없는 경로: /admin/new-route");
  });

  it("--update-baseline only updates decreased values and does not reflect increases", () => {
    const budgetFile = path.join(tempDir, "reads-budget.json");
    fs.writeFileSync(budgetFile, JSON.stringify({ "/admin": 100, "/admin/products": 50, "/admin/customers": 30 }, null, 2));
    const facts = {
      ux: { reads: { "/admin": { total: 60 }, "/admin/products": { total: 80 }, "/admin/customers": { total: 30 } } },
    };
    const { budget, updatedCount } = updateBaseline(facts, budgetFile);
    expect(updatedCount).toBe(1);
    expect(budget["/admin"]).toBe(60);
    expect(budget["/admin/products"]).toBe(50);
    expect(budget["/admin/customers"]).toBe(30);
    expect(JSON.parse(fs.readFileSync(budgetFile, "utf8"))).toEqual({ "/admin": 60, "/admin/products": 50, "/admin/customers": 30 });
  });

  it("--init only works when budget file is empty or new", () => {
    const budgetFile = path.join(tempDir, "reads-budget.json");
    fs.writeFileSync(budgetFile, "{}");
    const facts = { ux: { reads: { "/admin": { total: 80 }, "/admin/customers": { total: 20 } } } };
    const created = initBudget(facts, budgetFile);
    expect(created).toEqual({ "/admin": 80, "/admin/customers": 20 });
    expect(() => initBudget(facts, budgetFile)).toThrow(/초기화 불가/);
  });

  it("excludes time-cached collections from per-screen read count", () => {
    const facts = {
      lane: { commit: headCommit },
      ux: { reads: { "/admin/a": { total: 4, byCollection: { users: 2, system_feature_flags: 2 } } } },
    };
    const res = judgeReadBudget(facts, { "/admin/a": 2 }, baseDir);
    expect(res.pass).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it("checks lane-wide total cap for time-cached collections (12 pass, cap+1 fail)", () => {
    const makeFacts = (count) => ({
      lane: { commit: headCommit },
      ux: { reads: { "/admin": { total: count, byCollection: { system_feature_flags: count } } } },
    });
    expect(judgeReadBudget(makeFacts(12), { "/admin": 100 }, baseDir).pass).toBe(true);
    const failRes = judgeReadBudget(makeFacts(TIME_CACHED_TOTAL_CAP + 1), { "/admin": 100 }, baseDir);
    expect(failRes.pass).toBe(false);
    expect(failRes.errors.some((e) => e.includes("시간 캐시 컬렉션 합계"))).toBe(true);
  });

  it("FLAGREAD1: 시간 캐시 상한은 21 이고 21 은 통과, 22 는 실패", () => {
    expect(TIME_CACHED_TOTAL_CAP).toBe(21);
    const makeFacts = (count) => ({
      lane: { commit: headCommit },
      ux: { reads: { "/admin": { total: count, byCollection: { system_feature_flags: count } } } },
    });
    expect(judgeReadBudget(makeFacts(21), { "/admin": 100 }, baseDir).pass).toBe(true);
    expect(judgeReadBudget(makeFacts(22), { "/admin": 100 }, baseDir).pass).toBe(false);
  });

  it("TCACHE2: authLocks·systemConfigs 는 화면 예산에서 빠지고 컬렉션별 상한(6·14)으로만 본다", () => {
    expect(TIME_CACHED_CAPS).toEqual({ system_feature_flags: 21, authLocks: 6, systemConfigs: 14 });
    const facts = (a, s) => ({
      lane: { commit: headCommit },
      ux: { reads: { "/admin/x": { total: 10 + a + s, byCollection: { users: 10, authLocks: a, systemConfigs: s } } } },
    });
    expect(judgeReadBudget(facts(6, 14), { "/admin/x": 10 }, baseDir).pass).toBe(true);
    const overA = judgeReadBudget(facts(7, 0), { "/admin/x": 10 }, baseDir);
    expect(overA.pass).toBe(false);
    expect(overA.errors.some((e) => e.includes("authLocks 7건 > 상한 6"))).toBe(true);
    const overS = judgeReadBudget(facts(0, 15), { "/admin/x": 10 }, baseDir);
    expect(overS.pass).toBe(false);
    expect(overS.errors.some((e) => e.includes("systemConfigs 15건 > 상한 14"))).toBe(true);
  });

  it("handles legacy numeric data format without deduction", () => {
    const facts = { lane: { commit: headCommit }, ux: { reads: { "/admin": 10 } } };
    const res = judgeReadBudget(facts, { "/admin": 5 }, baseDir);
    expect(res.pass).toBe(false);
    expect(res.errors).toContain("화면 /admin 읽기 10건 > 예산 5(허용 6)");
  });

  it("fails when path in budget is missing from measurements", () => {
    const facts = { lane: { commit: headCommit }, ux: { reads: { "/admin": 5 } } };
    const res = judgeReadBudget(facts, { "/admin": 5, "/admin/missing": 10 }, baseDir);
    expect(res.pass).toBe(false);
    expect(res.errors).toContain("측정 결과에 없는 경로: /admin/missing");
  });
});
