import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");
const DEFAULT_FACTS_REL = "_prod_batches/ADMIN_FULL_QA_20260918/facts-full.json";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export const EXPECTED_ROUTES = [
  "/",
  "/strength",
  "/tools",
  "/apply",
  "/survey",
  "/privacy",
  "/terms",
  "/404",
];
export const THEMES = ["light", "dark"];
export const VIEWPORTS = ["pc", "m375"];

export const EXPECTED_KEYS = [];
for (const vp of VIEWPORTS) {
  for (const th of THEMES) {
    for (const p of EXPECTED_ROUTES) {
      EXPECTED_KEYS.push(`partners:${vp}:${th}:${p}`);
    }
  }
}

export function judgePartnersUx(facts, now = Date.now(), fileMtime = null) {
  const errors = [];
  if (!facts || typeof facts !== "object") {
    return { pass: false, errors: ["facts 객체 무효"] };
  }

  const pTime = facts.lane?.startedAt ? new Date(facts.lane.startedAt).getTime() : null;
  const factTime =
    pTime !== null && !isNaN(pTime)
      ? pTime
      : typeof fileMtime === "number" && !isNaN(fileMtime)
      ? fileMtime
      : null;
  if (factTime === null) {
    errors.push("실행 시각(lane.startedAt 또는 파일 mtime) 확인 불가");
  } else {
    const ageMs = now - factTime;
    if (ageMs > SEVEN_DAYS_MS) errors.push(`facts 7일 초과 (${(ageMs / 864e5).toFixed(1)}일 경과)`);
    else if (ageMs < -60000) errors.push("facts 생성 시점이 미래 시각");
  }

  if (!facts.uxPartners) {
    errors.push("파트너스 사이트 화면 품질 점검(uxPartners) 결과 없음");
    return { pass: false, errors };
  }

  const ux = facts.uxPartners;
  if (ux.error) {
    errors.push(`파트너스 사이트 화면 품질 점검(uxPartners) 실행 오류: ${ux.error}`);
    return { pass: false, errors };
  }

  const total = ux.total ?? 0;
  const contrast = ux.contrast ?? 0;
  const clip = ux.clip ?? 0;
  const overlap = ux.overlap ?? 0;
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
  const badCount = contrast + clip + overlap + consoleErrors + timeOnly + english + navFail;

  if (total < 32 || badCount !== 0 || missingKeys.length > 0) {
    const parts = [];
    if (total < 32) parts.push(`화면수 ${total}<32`);
    if (missingKeys.length > 0) parts.push(`측정 누락 ${missingKeys.length}건`);
    if (contrast > 0) parts.push(`대비 ${contrast}`);
    if (clip > 0) parts.push(`잘림 ${clip}`);
    if (overlap > 0) parts.push(`겹침 ${overlap}`);
    if (consoleErrors > 0) parts.push(`콘솔오류 ${consoleErrors}`);
    if (timeOnly > 0) parts.push(`날짜없는시각 ${timeOnly}`);
    if (english > 0) parts.push(`영어문구 ${english}`);
    if (navFail > 0) parts.push(`이동실패 ${navFail}`);

    errors.push(`파트너스 사이트 화면 품질 점검 실패: ${parts.join(", ")}`);
  }

  return { pass: errors.length === 0, errors };
}

export async function checkPartnersUxGate(baseDir = defaultBaseDir) {
  const gateName = "파트너스 사이트 화면 품질 (check-partners-ux)";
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

  const result = judgePartnersUx(facts, Date.now(), fileMtime);
  if (!result.pass) {
    const details = result.errors.join("\n");
    return { name: gateName, pass: false, error: details };
  }

  return { name: gateName, pass: true };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const result = await checkPartnersUxGate(defaultBaseDir);
  if (result.pass) {
    console.log(`✅ [check-partners-ux] PASS: ${result.name}`);
    process.exit(0);
  } else {
    console.error(`❌ [check-partners-ux] FAIL:\n${result.error}`);
    process.exit(1);
  }
}
