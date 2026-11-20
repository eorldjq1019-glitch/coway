import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ROUTES } from "./admin-qa/scenarios/routes-all.mjs";
import { isFactsCurrent } from "./qa-commit.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");
const DEFAULT_FACTS_REL = "_prod_batches/ADMIN_FULL_QA_20260918/facts-full.json";
const RENEW_CMD = "node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios routes-all,write-safe,destructive,external,flag-toggles --integration --ux --out _prod_batches/ADMIN_FULL_QA_20260918/facts-full.json";

export const EXPECTED_ROLES = ["manager", "agent"];
export const EXPECTED_VIEWPORTS = ["pc", "m375"];
export const EXPECTED_PAGE_ROUTES = ROUTES.filter((r) => r.kind === "page");

export const EXPECTED_KEYS = [];
for (const role of EXPECTED_ROLES) {
  for (const vp of EXPECTED_VIEWPORTS) {
    for (const r of EXPECTED_PAGE_ROUTES) {
      EXPECTED_KEYS.push(`role:${role}:${vp}:${r.path}`);
    }
  }
}

export function judgeRoleUx(facts, now = Date.now(), fileMtime = null, baseDir = defaultBaseDir) {
  const errors = [];
  if (!facts || typeof facts !== "object") {
    return { pass: false, errors: ["facts 객체 무효"] };
  }

  if (!isFactsCurrent(facts.lane?.commit, baseDir)) {
    errors.push(`점검 결과가 지금 코드로 돌린 것이 아닙니다 — ${RENEW_CMD}`);
  }

  if (!facts.uxRoles) {
    errors.push("팀장·상담원 화면 품질 점검(uxRoles) 결과 없음");
    return { pass: false, errors };
  }

  const ux = facts.uxRoles;
  if (ux.error) {
    errors.push(`팀장·상담원 화면 품질 점검(uxRoles) 실행 오류: ${ux.error}`);
    return { pass: false, errors };
  }

  const total = ux.total ?? 0;
  const contrast = ux.contrast ?? 0;
  const clip = ux.clip ?? 0;
  const consoleErrors = ux.consoleErrors ?? 0;
  const timeOnly = ux.timeOnly ?? 0;
  const english = ux.english ?? 0;
  const navFail = ux.navFail ?? 0;
  const sessionLost = ux.sessionLost ?? 0;

  const measuredKeySet = new Set(
    Array.isArray(ux.measuredKeys)
      ? ux.measuredKeys
      : (ux.items || []).map((it) => it.key).filter(Boolean)
  );

  const missingKeys = EXPECTED_KEYS.filter((k) => !measuredKeySet.has(k));
  const badCount = contrast + clip + consoleErrors + timeOnly + english + navFail + sessionLost;

  if (total < EXPECTED_KEYS.length || badCount !== 0 || missingKeys.length > 0) {
    const parts = [];
    if (total < EXPECTED_KEYS.length) parts.push(`화면수 ${total}<${EXPECTED_KEYS.length}`);
    if (missingKeys.length > 0) parts.push(`측정 누락 ${missingKeys.length}건`);
    if (contrast > 0) parts.push(`대비 ${contrast}`);
    if (clip > 0) parts.push(`잘림 ${clip}`);
    if (consoleErrors > 0) parts.push(`콘솔오류 ${consoleErrors}`);
    if (timeOnly > 0) parts.push(`날짜없는시각 ${timeOnly}`);
    if (english > 0) parts.push(`영어문구 ${english}`);
    if (navFail > 0) parts.push(`이동실패 ${navFail}`);
    if (sessionLost > 0) parts.push(`세션 끊김 ${sessionLost}곳 — 측정 안 됨`);

    errors.push(`팀장·상담원 화면 품질 점검 실패: ${parts.join(", ")}`);
  }

  return { pass: errors.length === 0, errors };
}

export async function checkRoleUxGate(baseDir = defaultBaseDir) {
  const gateName = "팀장·상담원 화면 품질 (check-role-ux)";
  const factsPath = path.resolve(baseDir, DEFAULT_FACTS_REL);

  if (!fs.existsSync(factsPath)) {
    const msg = `facts-full.json 부재: ${factsPath}`;
    return { name: gateName, pass: false, error: msg };
  }

  let facts;
  try {
    facts = JSON.parse(fs.readFileSync(factsPath, "utf8"));
  } catch (err) {
    const msg = `facts-full.json 파싱 실패: ${err.message}`;
    return { name: gateName, pass: false, error: msg };
  }

  let fileMtime = null;
  try {
    fileMtime = fs.statSync(factsPath).mtimeMs;
  } catch {}

  const result = judgeRoleUx(facts, Date.now(), fileMtime, baseDir);
  if (!result.pass) {
    const details = result.errors.join("\n");
    return { name: gateName, pass: false, error: details };
  }

  return { name: gateName, pass: true };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const result = await checkRoleUxGate(defaultBaseDir);
  if (result.pass) {
    console.log(`✅ [check-role-ux] PASS: ${result.name}`);
    process.exit(0);
  } else {
    console.error(`❌ [check-role-ux] FAIL:\n${result.error}`);
    process.exit(1);
  }
}
