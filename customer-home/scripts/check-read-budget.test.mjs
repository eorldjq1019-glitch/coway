import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import {
  judgeReadBudget,
  initBudget,
  updateBaseline,
} from "./check-read-budget.mjs";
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
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {}
  });

  it("fails with empty budget file", () => {
    const facts = {
      lane: { commit: headCommit },
      ux: {
        reads: {
          "/admin": { total: 10, byCollection: {} },
        },
      },
    };
    const res = judgeReadBudget(facts, {}, baseDir);
    expect(res.pass).toBe(false);
    expect(res.errors).toContain("예산 미설정 — 첫 측정 후 --init 으로 생성");
  });

  it("fails when facts has no reads", () => {
    const facts = {
      lane: { commit: headCommit },
      ux: {},
    };
    const budget = { "/admin": 50 };
    const res = judgeReadBudget(facts, budget, baseDir);
    expect(res.pass).toBe(false);
    expect(res.errors).toContain("화면별 읽기 수(facts.ux.reads) 결과 없음");
  });

  it("fails when read count exceeds budget", () => {
    const facts = {
      lane: { commit: headCommit },
      ux: {
        reads: {
          "/admin": { total: 300, byCollection: { consultationRequests: 300 } },
          "/admin/customers": { total: 15, byCollection: {} },
        },
      },
    };
    const budget = {
      "/admin": 100,
      "/admin/customers": 20,
    };
    const res = judgeReadBudget(facts, budget, baseDir);
    expect(res.pass).toBe(false);
    expect(res.errors).toContain("화면 /admin 읽기 300건 > 예산 100(허용 115)");
  });

  it("passes when read count is within budget", () => {
    const facts = {
      lane: { commit: headCommit },
      ux: {
        reads: {
          "/admin": { total: 80, byCollection: {} },
          "/admin/customers": { total: 15, byCollection: {} },
        },
      },
    };
    const budget = {
      "/admin": 100,
      "/admin/customers": 20,
    };
    const res = judgeReadBudget(facts, budget, baseDir);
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
      ux: {
        reads: {
          "/admin": { total: 50, byCollection: {} },
          "/admin/new-route": { total: 5, byCollection: {} },
        },
      },
    };
    const budget = {
      "/admin": 100,
    };
    const res = judgeReadBudget(facts, budget, baseDir);
    expect(res.pass).toBe(false);
    expect(res.errors).toContain("예산 파일에 없는 경로: /admin/new-route");
  });

  it("--update-baseline only updates decreased values and does not reflect increases", () => {
    const budgetFile = path.join(tempDir, "reads-budget.json");
    fs.writeFileSync(
      budgetFile,
      JSON.stringify(
        {
          "/admin": 100,
          "/admin/products": 50,
          "/admin/customers": 30,
        },
        null,
        2
      )
    );

    const facts = {
      ux: {
        reads: {
          "/admin": { total: 60 }, // decreased from 100 -> should update to 60
          "/admin/products": { total: 80 }, // increased from 50 -> should STAY 50
          "/admin/customers": { total: 30 }, // unchanged -> stays 30
        },
      },
    };

    const { budget, updatedCount } = updateBaseline(facts, budgetFile);
    expect(updatedCount).toBe(1);
    expect(budget["/admin"]).toBe(60);
    expect(budget["/admin/products"]).toBe(50);
    expect(budget["/admin/customers"]).toBe(30);

    const saved = JSON.parse(fs.readFileSync(budgetFile, "utf8"));
    expect(saved).toEqual({
      "/admin": 60,
      "/admin/products": 50,
      "/admin/customers": 30,
    });
  });

  it("--init only works when budget file is empty or new", () => {
    const budgetFile = path.join(tempDir, "reads-budget.json");
    fs.writeFileSync(budgetFile, "{}");

    const facts = {
      ux: {
        reads: {
          "/admin": { total: 80 },
          "/admin/customers": { total: 20 },
        },
      },
    };

    // When empty, init succeeds
    const created = initBudget(facts, budgetFile);
    expect(created).toEqual({
      "/admin": 80,
      "/admin/customers": 20,
    });

    // When already populated, init throws error
    expect(() => initBudget(facts, budgetFile)).toThrow(/초기화 불가/);
  });
});
