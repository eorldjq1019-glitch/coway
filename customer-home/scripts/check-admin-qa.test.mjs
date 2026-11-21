import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { judgeGate, RENEW_CMD } from "./check-admin-qa.mjs";
import { TAB_TARGETS, DIALOG_TARGETS } from "./admin-qa/uxTabTargets.mjs";
import { currentHead } from "./qa-commit.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const expectedPath = path.resolve(__dirname, "../_prod_batches/ADMIN_FULL_QA_20260918/expected.json");
const expected = JSON.parse(fs.readFileSync(expectedPath, "utf8"));

function buildValidMockFacts(exp) {
  const routesTotal = exp?.routesTotal ?? 28;
  const routes = Object.fromEntries(
    Array.from({ length: routesTotal }, (_, i) => [`/route${i + 1}`, { pass: true, mode: "ui" }])
  );
  const uiReq = new Set([
    ...(exp?.uiRequired || []),
    ...(exp?.uiRequiredDestructive || []),
  ]);
  const allowedSkips = new Set(exp?.allowedSkips || []);
  const scenarios = {};
  for (const g of ["write-safe", "destructive", "external", "flag-toggles"]) {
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
  const tabDialogKeys = [];
  for (const vp of ["pc", "m375"]) {
    for (const th of ["light", "dark"]) {
      for (const [rPath, tabs] of Object.entries(TAB_TARGETS)) {
        const name = rPath.replace("/admin", "") || "/";
        for (const tab of tabs) {
          tabDialogKeys.push(`${vp}:${th}:${name}#${tab}`);
        }
      }
      for (const diag of DIALOG_TARGETS) {
        tabDialogKeys.push(`${vp}:${th}:[${diag.key}]`);
        if (diag.tabs) {
          for (const tab of diag.tabs) {
            tabDialogKeys.push(`${vp}:${th}:[${diag.key}#${tab}]`);
          }
        }
      }
    }
  }
  return {
    lane: {
      emulator: "127.0.0.1:8080",
      port: 3002,
      nonce: "selftest-nonce-12345",
      startedAt: new Date().toISOString(),
      commit: currentHead(path.resolve(__dirname, "..")),
      mode: "emulator",
    },
    routes,
    scenarios,
    summary: {
      routes: { total: routesTotal, fail: 0 },
      scenarios: {
        total,
        pass: total - skippedCount,
        fail: 0,
        skipped: skippedCount,
      },
      sessionLost: 0,
    },
    integration: {
      total: intCount,
      pass: intCount,
      fail: 0,
      skipped: 0,
    },
    ux: {
      total: 186,
      contrast: 0,
      clip: 0,
      overlap: 0,
      consoleErrors: 0,
      timeOnly: 0,
      english: 0,
      navFail: 0,
      sessionLost: 0,
      items: [
        ...(["pc", "m375"].flatMap((vp) =>
          ["light", "dark"].flatMap((th) =>
            ["인테이크", "견적", "예약"].map((tab) => ({
              key: `${vp}:${th}:[상세-${tab}]`,
              contrast: 0,
              low: [],
              clip: [],
              overlap: [],
              timeOnly: [],
              english: [],
              consoleErrors: [],
            }))
          )
        )),
      ],
      measuredKeys: [
        ...(["pc", "m375"].flatMap((vp) =>
          ["light", "dark"].flatMap((th) =>
            ["인테이크", "견적", "예약"].map((tab) => `${vp}:${th}:[상세-${tab}]`)
          )
        )),
        ...tabDialogKeys,
      ],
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

  it("routesTotal 28 정상 통과", () => {
    const now = Date.now();
    const facts = buildValidMockFacts(expected);
    expect(Object.keys(facts.routes)).toHaveLength(29);
    expect(facts.summary.routes.total).toBe(29);
    const res = judgeGate(facts, now, expected);
    expect(res.pass).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it("sessionLost 1 → FAIL (세션 끊김 1곳 — 측정 안 됨)", () => {
    const now = Date.now();
    const facts = buildValidMockFacts(expected);
    facts.ux.sessionLost = 1;
    const res = judgeGate(facts, now, expected);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("세션 끊김 1곳 — 측정 안 됨"))).toBe(true);
  });

  it("커밋 불일치 facts → FAIL", () => {
    const now = Date.now();
    const facts = buildValidMockFacts(expected);
    facts.lane.commit = "stale-commit-0000000";
    const res = judgeGate(facts, now, expected);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("점검 결과가 지금 코드로 돌린 것이 아닙니다"))).toBe(true);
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

  it("ux 없음 → 실패", () => {
    const now = Date.now();
    const facts = buildValidMockFacts(expected);
    delete facts.ux;
    const res = judgeGate(facts, now, expected);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("화면 품질 점검(--ux) 결과 없음"))).toBe(true);
  });

  it("ux 전부 0·total 186 → 통과", () => {
    const now = Date.now();
    const facts = buildValidMockFacts(expected);
    const validItems = facts.ux.items;
    const validMeasuredKeys = facts.ux.measuredKeys;
    facts.ux = {
      total: 186,
      contrast: 0,
      clip: 0,
      overlap: 0,
      consoleErrors: 0,
      timeOnly: 0,
      english: 0,
      navFail: 0,
      items: validItems,
      measuredKeys: validMeasuredKeys,
    };
    const res = judgeGate(facts, now, expected);
    expect(res.pass).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it("contrast 2 → 실패(메시지에 '대비 2')", () => {
    const now = Date.now();
    const facts = buildValidMockFacts(expected);
    facts.ux.contrast = 2;
    facts.ux.items = [{ key: "pc:dark:/products", contrast: 2 }];
    const res = judgeGate(facts, now, expected);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("대비 2"))).toBe(true);
  });

  it("total 50 → 실패", () => {
    const now = Date.now();
    const facts = buildValidMockFacts(expected);
    facts.ux.total = 50;
    const res = judgeGate(facts, now, expected);
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("화면수 50<180"))).toBe(true);
  });

  describe("FX-UXG3 — 상담 관리 창 측정 검증", () => {
    it("① 12키 다 있음 → 통과", () => {
      const now = Date.now();
      const facts = buildValidMockFacts(expected);
      const res = judgeGate(facts, now, expected);
      expect(res.pass).toBe(true);
      expect(res.errors).toHaveLength(0);
    });

    it("② [상세-견적] 한 조합 빠짐 → 실패·상세 창 측정 누락 1건", () => {
      const now = Date.now();
      const facts = buildValidMockFacts(expected);
      facts.ux.items = facts.ux.items.filter((it) => it.key !== "pc:light:[상세-견적]");
      if (facts.ux.measuredKeys) {
        facts.ux.measuredKeys = facts.ux.measuredKeys.filter((k) => k !== "pc:light:[상세-견적]");
      }
      const res = judgeGate(facts, now, expected);
      expect(res.pass).toBe(false);
      expect(res.errors.some((e) => e.includes("상세 창 측정 누락 1건"))).toBe(true);
    });

    it("③ ux-sweep.mjs 에 waitFor 와 td:nth-child(2) 와 드로어 열기 실패 문자열", () => {
      const uxSweepSource = fs.readFileSync(path.resolve(__dirname, "admin-qa/ux-sweep.mjs"), "utf8");
      expect(uxSweepSource).toContain("waitFor");
      expect(uxSweepSource).toContain("td:nth-child(2)");
      expect(uxSweepSource).toContain("드로어 열기 실패");
    });
  });

  describe("FX-UX11 — measuredKeys 기반 측정 누락 판정", () => {
    it("items 엔 상세 키가 없고 measuredKeys 에 12키 다 있으면 통과", () => {
      const now = Date.now();
      const facts = buildValidMockFacts(expected);
      // items에 상세 키가 전혀 없더라도 measuredKeys에 12키가 있으면 통과
      facts.ux.items = facts.ux.items.filter((it) => !it.key.includes("[상세-"));
      expect(facts.ux.items.length).toBe(0);
      const res = judgeGate(facts, now, expected);
      expect(res.pass).toBe(true);
      expect(res.errors).toHaveLength(0);
    });

    it("measuredKeys 에서 1개 빠지면 상세 창 측정 누락 1건", () => {
      const now = Date.now();
      const facts = buildValidMockFacts(expected);
      facts.ux.items = [];
      facts.ux.measuredKeys = facts.ux.measuredKeys.filter((k) => k !== "m375:dark:[상세-인테이크]");
      const res = judgeGate(facts, now, expected);
      expect(res.pass).toBe(false);
      expect(res.errors.some((e) => e.includes("상세 창 측정 누락 1건"))).toBe(true);
    });
  });

  describe("FX-UXG6 — 탭·팝업 측정 누락 판정", () => {
    it("measuredKeys 에서 탭 키 1개 빼면 탭·팝업 측정 누락 1건", () => {
      const now = Date.now();
      const facts = buildValidMockFacts(expected);
      const targetTabKey = "pc:light:/customers#고객 목록";
      facts.ux.measuredKeys = facts.ux.measuredKeys.filter((k) => k !== targetTabKey);
      const res = judgeGate(facts, now, expected);
      expect(res.pass).toBe(false);
      expect(res.errors.some((e) => e.includes("탭·팝업 측정 누락 1건"))).toBe(true);
    });
  });

  it("QAGATE1: 갱신 명령이 flag-toggles 그룹까지 돌린다", () => {
    expect(RENEW_CMD).toContain("--scenarios routes-all,write-safe,destructive,external,flag-toggles");
  });
});

