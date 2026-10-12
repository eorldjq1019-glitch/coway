import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ROUTES } from "./admin-qa/scenarios/routes-all.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");
const DEFAULT_FACTS_REL = "_prod_batches/ADMIN_FULL_QA_20260918/facts-full.json";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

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

export function judgeRoleUx(facts, now = Date.now(), fileMtime = null) {
  const errors = [];
  if (!facts || typeof facts !== "object") {
    return { pass: false, errors: ["facts 객체 무효"] };
  }

  const pTime = facts.lane?.startedAt ? new Date(facts.lane.startedAt).getTime() : null;
  const factTime = pTime !== null && !isNaN(pTime) ? pTime : (typeof fileMtime === "number" && !isNaN(fileMtime) ? fileMtime : null);
  if (factTime === null) {
    errors.push("실행 시각(lane.startedAt 또는 파일 mtime) 확인 불가");
  } else {
    const ageMs = now - factTime;
    if (ageMs > SEVEN_DAYS_MS) errors.push(`facts 7일 초과 (${(ageMs / 864e5).toFixed(1)}일 경과)`);
    else if (ageMs < -60000) errors.push("facts 생성 시점이 미래 시각");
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

  const measuredKeySet = new Set(
    Array.isArray(ux.measuredKeys)
      ? ux.measuredKeys
      : (ux.items || []).map((it) => it.key).filter(Boolean)
  );

  const missingKeys = EXPECTED_KEYS.filter((k) => !measuredKeySet.has(k));
  const badCount = contrast + clip + consoleErrors + timeOnly + english + navFail;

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

  const result = judgeRoleUx(facts, Date.now(), fileMtime);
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
