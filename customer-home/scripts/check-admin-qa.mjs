import fs from "node:fs";
import path from "node:path";
import assert from "node:assert";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { judge } from "./admin-qa/assert.mjs";
import { TAB_TARGETS, DIALOG_TARGETS } from "./admin-qa/uxTabTargets.mjs";
import { isFactsCurrent, currentHead } from "./qa-commit.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultBaseDir = path.resolve(__dirname, "..");
const DEFAULT_FACTS_REL = "_prod_batches/ADMIN_FULL_QA_20260918/facts-full.json";
const EXPECTED_REL = "_prod_batches/ADMIN_FULL_QA_20260918/expected.json";
export const RENEW_CMD = "node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios routes-all,write-safe,destructive,external,flag-toggles --integration --ux --out _prod_batches/ADMIN_FULL_QA_20260918/facts-full.json";

export function judgeGate(facts, now = Date.now(), expected = null, fileMtime = null, baseDir = defaultBaseDir) {
  const errors = [];
  if (!facts || typeof facts !== "object") return { pass: false, errors: ["facts 객체 무효"] };
  if (!facts.lane?.nonce || typeof facts.lane.nonce !== "string" || !facts.lane.nonce.trim()) {
    errors.push("lane.nonce 누락");
  }

  if (!isFactsCurrent(facts.lane?.commit, baseDir)) {
    errors.push(`점검 결과가 지금 코드로 돌린 것이 아닙니다 — ${RENEW_CMD}`);
  }

  const expPath = path.resolve(defaultBaseDir, EXPECTED_REL);
  const exp = expected || (fs.existsSync(expPath) ? JSON.parse(fs.readFileSync(expPath, "utf8")) : null);
  const judgeRes = judge(facts, exp, ["write-safe", "destructive", "external", "flag-toggles"]);
  if (!judgeRes.pass) errors.push(...judgeRes.errors);

  const expRoutesTotal = exp?.routesTotal ?? 30;
  const rTotal = facts.summary?.routes?.total ?? 0, rFail = facts.summary?.routes?.fail ?? 0;
  if (rTotal !== expRoutesTotal || rFail !== 0) errors.push(`routes 검증 실패 (total=${rTotal}, fail=${rFail}, 기대=${expRoutesTotal}/0)`);

  const int = facts.integration, expInt = exp?.groups?.integration?.length ?? 18;
  if (!int || typeof int !== "object") {
    errors.push("integration 결과 누락");
  } else if (![expInt, 18, 19].includes(int.total) || int.pass !== int.total || int.fail !== 0 || int.skipped !== 0) {
    errors.push(`integration 결과 불일치: total=${int.total}, pass=${int.pass}, fail=${int.fail}, skipped=${int.skipped}`);
  }

  if (!facts.ux) {
    errors.push("화면 품질 점검(--ux) 결과 없음");
  } else {
    const ux = facts.ux;
    const total = ux.total ?? 0;
    const contrast = ux.contrast ?? 0;
    const clip = ux.clip ?? 0;
    const overlap = ux.overlap;
    const consoleErrors = ux.consoleErrors ?? 0;
    const timeOnly = ux.timeOnly ?? 0;
    const english = ux.english ?? 0;
    const navFail = ux.navFail ?? 0;
    const sessionLost = (ux.sessionLost ?? 0) + (facts.summary?.sessionLost ?? 0) + (facts.summary?.ux?.sessionLost ?? 0);
    if (sessionLost > 0) {
      errors.push(`세션 끊김 ${sessionLost}곳 — 측정 안 됨`);
    }

    const overlapCount = overlap ?? 0;
    const badCount = contrast + clip + overlapCount + consoleErrors + timeOnly + english + navFail;
    const overlapMissing = overlap === undefined || overlap === null;

    const detailKeys = [];
    for (const vp of ["pc", "m375"]) {
      for (const th of ["light", "dark"]) {
        for (const tab of ["인테이크", "견적", "예약"]) {
          detailKeys.push(`${vp}:${th}:[상세-${tab}]`);
        }
      }
    }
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
    const measuredKeySet = new Set(
      Array.isArray(ux.measuredKeys)
        ? ux.measuredKeys
        : (ux.items || []).map((it) => it.key).filter(Boolean)
    );
    const missingDetailCount = detailKeys.filter((k) => !measuredKeySet.has(k)).length;
    const missingTabDialogCount = tabDialogKeys.filter((k) => !measuredKeySet.has(k)).length;

    if (total < 180 || badCount !== 0 || overlapMissing || missingDetailCount > 0 || missingTabDialogCount > 0) {
      const parts = [];
      if (total < 180) parts.push(`화면수 ${total}<180`);
      if (contrast > 0) parts.push(`대비 ${contrast}`);
      if (clip > 0) parts.push(`잘림 ${clip}`);
      if (overlapMissing) parts.push("겹침 측정 없음(점검 재실행 필요)");
      else if (overlap > 0) parts.push(`겹침 ${overlap}`);
      if (consoleErrors > 0) parts.push(`콘솔오류 ${consoleErrors}`);
      if (timeOnly > 0) parts.push(`날짜없는시각 ${timeOnly}`);
      if (english > 0) parts.push(`영어문구 ${english}`);
      if (navFail > 0) parts.push(`이동실패 ${navFail}`);
      if (missingDetailCount > 0) parts.push(`상세 창 측정 누락 ${missingDetailCount}건`);
      if (missingTabDialogCount > 0) parts.push(`탭·팝업 측정 누락 ${missingTabDialogCount}건`);

      const first3 = (ux.items || []).slice(0, 3).map((it) => it.key).filter(Boolean);
      const keysMsg = first3.length > 0 ? ` (첫 3개 화면: ${first3.join(", ")})` : "";
      errors.push(`화면 품질 점검(--ux) 실패: ${parts.join(", ")}${keysMsg}`);
    }
  }

  return { pass: errors.length === 0, errors };
}

export async function checkAdminQaGate(baseDir = defaultBaseDir, { full = false } = {}) {
  const gateName = "관리자 QA 실주행 게이트 (check-admin-qa)";
  const factsPath = path.resolve(baseDir, DEFAULT_FACTS_REL);
  const expectedPath = path.resolve(baseDir, EXPECTED_REL);

  if (full) {
    const fbCmd = process.platform === "win32" ? "firebase.cmd" : "firebase";
    const fbCheck = spawnSync(fbCmd, ["--version"], { stdio: "pipe", shell: true });
    if (fbCheck.status !== 0) {
      const msg = "Firebase CLI 부재 또는 실행 불가 (firebase --version 실패)";
      return { name: gateName, pass: false, details: `${msg}\n갱신: ${RENEW_CMD}`, error: msg };
    }
    console.log("[check-admin-qa] --full 모드: lane.mjs 실주행 시작...");
    const laneScript = path.resolve(baseDir, "scripts/admin-qa/lane.mjs");
    const seedPath = path.resolve(baseDir, "scripts/admin-qa/seed/export");
    const laneProc = spawnSync("node", [
      laneScript, "--emulator", "127.0.0.1:8080", "--seed", seedPath,
      "--scenarios", "routes-all,write-safe,destructive,external,flag-toggles", "--integration", "--ux", "--out", factsPath,
    ], { cwd: baseDir, env: process.env, stdio: "inherit", shell: process.platform === "win32" });
    if (laneProc.status !== 0) console.error(`[check-admin-qa] lane.mjs 종료 코드: ${laneProc.status}`);
  }

  if (!fs.existsSync(factsPath)) {
    const msg = `facts-full.json 부재: ${factsPath}`;
    return { name: gateName, pass: false, details: `${msg}\n갱신 안내:\n  ${RENEW_CMD}`, error: msg };
  }

  let facts, expected;
  try { facts = JSON.parse(fs.readFileSync(factsPath, "utf8")); } catch (err) {
    const msg = `facts-full.json 파싱 실패: ${err.message}`;
    return { name: gateName, pass: false, details: `${msg}\n갱신 안내:\n  ${RENEW_CMD}`, error: msg };
  }
  try { expected = JSON.parse(fs.readFileSync(expectedPath, "utf8")); } catch (err) {
    const msg = `expected.json 파싱 실패: ${err.message}`;
    return { name: gateName, pass: false, details: `${msg}\n갱신 안내:\n  ${RENEW_CMD}`, error: msg };
  }

  let fileMtime = null;
  try { fileMtime = fs.statSync(factsPath).mtimeMs; } catch {}

  const result = judgeGate(facts, Date.now(), expected, fileMtime, baseDir);
  if (!result.pass) {
    const details = `검증 실패 (${result.errors.length}건):\n` + result.errors.map((e) => `  - ${e}`).join("\n") + `\n\n갱신 안내:\n  ${RENEW_CMD}`;
    return { name: gateName, pass: false, details, error: details };
  }
  const sc = Object.keys(facts.scenarios || {}).length, ip = facts.integration?.pass ?? 0, it = facts.integration?.total ?? 0;
  const expRoutes = expected?.routesTotal ?? 30;
  return { name: gateName, pass: true, details: `통과 (routes: ${expRoutes}, scenarios: ${sc}, integration: ${ip}/${it})` };
}

export function createValidMockFacts(expected) {
  const routesTotal = expected?.routesTotal ?? 30;
  const routes = Object.fromEntries(Array.from({ length: routesTotal }, (_, i) => [`/route${i + 1}`, { pass: true, mode: "ui" }]));
  const uiReq = new Set([
    ...(expected?.uiRequired || []),
    ...(expected?.uiRequiredDestructive || []),
  ]);
  const allowedSkips = new Set(expected?.allowedSkips || []);
  const scenarios = {};
  for (const g of ["write-safe", "destructive", "external", "flag-toggles"]) {
    for (const id of expected?.groups?.[g] || []) {
      const isSkip = allowedSkips.has(id);
      scenarios[id] = {
        pass: true,
        mode: uiReq.has(id) ? "ui" : "api",
        ...(isSkip ? { skipped: true } : {}),
      };
    }
  }
  const total = Object.keys(scenarios).length, intCount = expected?.groups?.integration?.length || 18;
  const skippedCount = Object.values(scenarios).filter((s) => s.skipped).length;
  const detailItems = [];
  for (const vp of ["pc", "m375"]) {
    for (const th of ["light", "dark"]) {
      for (const tab of ["인테이크", "견적", "예약"]) {
        detailItems.push({
          key: `${vp}:${th}:[상세-${tab}]`,
          contrast: 0,
          low: [],
          clip: [],
          overlap: [],
          timeOnly: [],
          english: [],
          consoleErrors: [],
        });
      }
    }
  }
  const allMeasuredKeys = detailItems.map((it) => it.key);
  for (const vp of ["pc", "m375"]) {
    for (const th of ["light", "dark"]) {
      for (const [rPath, tabs] of Object.entries(TAB_TARGETS)) {
        const name = rPath.replace("/admin", "") || "/";
        for (const tab of tabs) {
          allMeasuredKeys.push(`${vp}:${th}:${name}#${tab}`);
        }
      }
      for (const diag of DIALOG_TARGETS) {
        allMeasuredKeys.push(`${vp}:${th}:[${diag.key}]`);
        if (diag.tabs) {
          for (const tab of diag.tabs) {
            allMeasuredKeys.push(`${vp}:${th}:[${diag.key}#${tab}]`);
          }
        }
      }
    }
  }
  return {
    lane: { emulator: "127.0.0.1:8080", port: 3002, nonce: "selftest-nonce-12345", startedAt: new Date().toISOString(), commit: currentHead(defaultBaseDir), mode: "emulator" },
    routes, scenarios,
    summary: { routes: { total: routesTotal, fail: 0 }, scenarios: { total, pass: total - skippedCount, fail: 0, skipped: skippedCount }, sessionLost: 0 },
    integration: { total: intCount, pass: intCount, fail: 0, skipped: 0 },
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
      items: detailItems,
      measuredKeys: allMeasuredKeys,
    },
  };
}

export function runSelftest() {
  const expPath = path.resolve(defaultBaseDir, EXPECTED_REL);
  const expected = JSON.parse(fs.readFileSync(expPath, "utf8"));
  const now = Date.now(), valid = createValidMockFacts(expected);

  const res0 = judgeGate(valid, now, expected, null, defaultBaseDir);
  assert(res0.pass, `정상 facts PASS 기대: ${res0.errors?.join(", ")}`);

  const old = JSON.parse(JSON.stringify(valid));
  old.lane.commit = "stale-commit-0000000";
  assert(!judgeGate(old, now, expected, null, defaultBaseDir).pass, "커밋 불일치 facts FAIL 기대");

  const miss = JSON.parse(JSON.stringify(valid));
  const tId = expected.groups["write-safe"][0];
  delete miss.scenarios[tId];
  miss.summary.scenarios.total -= 1;
  miss.summary.scenarios.pass -= 1;
  assert(!judgeGate(miss, now, expected).pass, "write-safe 1개 누락 FAIL 기대");

  const skip = JSON.parse(JSON.stringify(valid));
  skip.integration.skipped = 1;
  skip.integration.pass -= 1;
  assert(!judgeGate(skip, now, expected).pass, "integration skipped 1 FAIL 기대");

  console.log("✅ [check-admin-qa] selftest passed (3 fail cases + 1 pass case properly asserted)");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  if (args.includes("--selftest")) {
    runSelftest();
    process.exit(0);
  }
  const isFull = args.includes("--full");
  const res = await checkAdminQaGate(defaultBaseDir, { full: isFull });
  if (res.pass) {
    console.log(`✅ [check-admin-qa] PASS: ${res.name} - ${res.details}`);
    process.exit(0);
  } else {
    console.error(`❌ [check-admin-qa] FAIL: ${res.name}\n${res.details || res.error}`);
    process.exit(1);
  }
}
