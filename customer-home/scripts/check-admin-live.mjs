import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isFactsCurrent, currentHead } from "./qa-commit.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const defaultBaseDir = path.resolve(__dirname, "..");
export const DEFAULT_FACTS_REL = "_prod_batches/ADMIN_LIVE_QA/facts-live.json";
export const RENEW_CMD = "node scripts/admin-qa/live.mjs --base http://localhost:3002 --out _prod_batches/ADMIN_LIVE_QA";
export const REQUIRED_ROLES = ["agent", "manager", "branch_manager", "developer", "president"];

export function judgeAdminLive(facts, baseDir = defaultBaseDir) {
  const errors = [];
  if (!facts || typeof facts !== "object") {
    return { pass: false, errors: ["facts-live.json 데이터 무효"] };
  }

  if (!isFactsCurrent(facts.lane?.commit, baseDir)) {
    errors.push(`점검 결과가 지금 코드로 돌린 것이 아닙니다 — ${RENEW_CMD}`);
  }

  if (facts.lane?.mode !== "live-readonly") {
    errors.push(`lane.mode 불일치: '${facts.lane?.mode}' (기대: 'live-readonly')`);
  }

  if (facts.lane?.firebaseProject !== "coway-2026") {
    errors.push(`firebaseProject 불일치: '${facts.lane?.firebaseProject}' (기대: 'coway-2026')`);
  }

  const roles = Array.isArray(facts.lane?.roles) ? facts.lane.roles : [];
  const missingRoles = REQUIRED_ROLES.filter((r) => !roles.includes(r));
  if (missingRoles.length > 0) {
    errors.push(`점검 역할 누락: ${missingRoles.join(", ")}`);
  }

  if (!Array.isArray(facts.visits)) {
    errors.push("방문 기록(visits)이 없습니다");
  }

  const planned = typeof facts.plannedVisits === "number" ? facts.plannedVisits : 0;
  if (planned < 20) {
    errors.push(`계획된 방문 수(plannedVisits)가 비정상적으로 작습니다: ${facts.plannedVisits ?? "부재"} (최소 20회)`);
  }

  if (Array.isArray(facts.visits) && typeof facts.plannedVisits === "number" && facts.visits.length < facts.plannedVisits) {
    errors.push(`실행된 방문 수(${facts.visits.length})가 계획된 방문 수(${facts.plannedVisits})보다 부족합니다`);
  }

  if (Array.isArray(facts.visits)) {
    const shellRoles = new Set(facts.visits.filter((v) => v && v.shell === true).map((v) => v.role));
    const missingShellRoles = REQUIRED_ROLES.filter((r) => !shellRoles.has(r));
    if (missingShellRoles.length > 0) {
      errors.push(`관리자 화면(.admin-shell) 진입 증거 부족 역할: ${missingShellRoles.join(", ")}`);
    }
  }

  const violations = Array.isArray(facts.violations) ? facts.violations : [];
  if (violations.length > 0) {
    const top10 = violations
      .slice(0, 10)
      .map((v, i) => `  ${i + 1}. [${v.role || "?"}][${v.theme || "?"}][${v.route || "?"}] ${v.kind}: ${v.detail}`);
    errors.push(`화면 점검 위반 ${violations.length}건 발생:\n${top10.join("\n")}`);
  }

  return { pass: errors.length === 0, errors };
}

export function createValidMockFactsLive(baseDir = defaultBaseDir) {
  const roleLabels = {
    agent: "상담원", manager: "팀장", branch_manager: "지점장", developer: "개발자", president: "사장님",
  };
  const mockVisits = REQUIRED_ROLES.flatMap((role) => [
    { role, theme: "light", route: "/inbox", ready: true, shell: true, loginScreen: false, roleLabel: roleLabels[role], darkApplied: false },
    { role, theme: "light", route: "/customers", ready: true, shell: true, loginScreen: false, roleLabel: roleLabels[role], darkApplied: false },
    { role, theme: "light", route: "/operations", ready: true, shell: true, loginScreen: false, roleLabel: roleLabels[role], darkApplied: false },
    { role, theme: role === "president" ? "dark" : "light", route: "/system", ready: true, shell: true, loginScreen: false, roleLabel: roleLabels[role], darkApplied: role === "president" },
  ]);

  return {
    lane: {
      commit: currentHead(baseDir),
      mode: "live-readonly",
      startedAt: new Date().toISOString(),
      base: "http://localhost:3002",
      firebaseProject: "coway-2026",
      roles: [...REQUIRED_ROLES],
      routeCount: 26,
    },
    plannedVisits: mockVisits.length,
    visits: mockVisits,
    violations: [],
    screenshots: [],
    changedRoutes: [],
  };
}

export async function checkAdminLiveGate(baseDir = defaultBaseDir) {
  const gateName = "관리자 운영 실주행 게이트 (check-admin-live)";
  const factsPath = path.resolve(baseDir, DEFAULT_FACTS_REL);

  if (!fs.existsSync(factsPath)) {
    const msg = `facts-live.json 부재: ${factsPath}`;
    return { name: gateName, pass: false, details: `${msg}\n갱신 안내:\n  ${RENEW_CMD}`, error: msg };
  }

  let facts;
  try {
    facts = JSON.parse(fs.readFileSync(factsPath, "utf8"));
  } catch (err) {
    const msg = `facts-live.json 파싱 실패: ${err.message}`;
    return { name: gateName, pass: false, details: `${msg}\n갱신 안내:\n  ${RENEW_CMD}`, error: msg };
  }

  const result = judgeAdminLive(facts, baseDir);
  if (!result.pass) {
    const details = `검증 실패 (${result.errors.length}건):\n` + result.errors.map((e) => `  - ${e}`).join("\n");
    return { name: gateName, pass: false, details, error: details };
  }

  return { name: gateName, pass: true, details: `통과 (5역할 완비, 방문 ${facts.visits.length}회 검증, 위반 0건)` };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  checkAdminLiveGate(defaultBaseDir).then((res) => {
    if (res.pass) {
      console.log(`✅ [check-admin-live] PASS: ${res.name}`);
      process.exit(0);
    } else {
      console.error(`❌ [check-admin-live] FAIL: ${res.name}\n${res.details || res.error}`);
      process.exit(1);
    }
  });
}
