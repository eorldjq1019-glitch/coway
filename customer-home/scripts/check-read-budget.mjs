import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isFactsCurrent } from "./qa-commit.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const defaultBaseDir = path.resolve(__dirname, "..");
export const DEFAULT_FACTS_REL = "_prod_batches/ADMIN_FULL_QA_20260918/facts-full.json";
export const DEFAULT_BUDGET_REL = "_prod_batches/ADMIN_FULL_QA_20260918/reads-budget.json";
export const BUDGET_TOLERANCE = 0.15;
export const RENEW_CMD =
  "node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios routes-all,write-safe,destructive,external,flag-toggles --integration --ux --out _prod_batches/ADMIN_FULL_QA_20260918/facts-full.json";

// 서버 30초 메모리 캐시라 화면 귀속이 레인 속도에 따라 바뀜 (featureFlags.ts)
export const TIME_CACHED_COLLECTIONS = ["system_feature_flags", "authLocks", "systemConfigs"];
// QAGATE1·FLAGREAD1: 파트너 스위치 서버 차단(FLAGGATE1)이 캐시 만료 뒤 첫 화면에서 스위치 문서를 읽는다. MENUFLAG2 가 menu_dashboard 를 더해 문서 7건, 실측 21 = 3회×7. 스위치 문서를 더하면 3씩 늘어난다. 운영에선 공개 스위치 조회가 어차피 30초마다 캐시를 채워 실제 읽기는 늘지 않는다
export const TIME_CACHED_TOTAL_CAP = 21;
// TCACHE2: authLocks 는 로그인 잠금 확인 60초 캐시(server/authLock.ts PW_LOCK_CACHE_MS), systemConfigs 는 실행마다 붙는 화면이 바뀐다(같은 커밋 두 실행 실측 authLocks 2·4, systemConfigs 10·12). 화면 예산에서 빼고 레인 전체를 컬렉션별로 본다
export const TIME_CACHED_CAPS = { system_feature_flags: TIME_CACHED_TOTAL_CAP, authLocks: 6, systemConfigs: 14 };

export function getEffectiveReadCount(data) {
  if (typeof data === "number") return data;
  const rawTotal = data?.total ?? 0;
  if (!data?.byCollection || typeof data.byCollection !== "object") return rawTotal;
  let cached = 0;
  for (const col of TIME_CACHED_COLLECTIONS) cached += data.byCollection[col] ?? 0;
  return Math.max(0, rawTotal - cached);
}

export function judgeReadBudget(facts, budget, baseDir = defaultBaseDir) {
  const errors = [];
  if (!facts || typeof facts !== "object") return { pass: false, errors: ["facts 객체 무효"] };
  if (!isFactsCurrent(facts.lane?.commit, baseDir)) {
    errors.push(`점검 결과가 지금 코드로 돌린 것이 아닙니다 — ${RENEW_CMD}`);
  }
  if (!budget || typeof budget !== "object" || Object.keys(budget).length === 0) {
    errors.push("예산 미설정 — 첫 측정 후 --init 으로 생성");
    return { pass: false, errors };
  }
  const reads = facts.ux?.reads;
  if (!reads || typeof reads !== "object" || Object.keys(reads).length === 0) {
    errors.push("화면별 읽기 수(facts.ux.reads) 결과 없음");
    return { pass: false, errors };
  }

  const timeCachedTotals = {};
  for (const [pathKey, data] of Object.entries(reads)) {
    if (typeof data === "object" && data?.byCollection) {
      for (const col of TIME_CACHED_COLLECTIONS) timeCachedTotals[col] = (timeCachedTotals[col] ?? 0) + (data.byCollection[col] ?? 0);
    }
    const total = getEffectiveReadCount(data);
    const limit = budget[pathKey];
    if (limit === undefined) {
      errors.push(`예산 파일에 없는 경로: ${pathKey}`);
    } else {
      const allowed = Math.ceil(limit * (1 + BUDGET_TOLERANCE));
      if (total > allowed) errors.push(`화면 ${pathKey} 읽기 ${total}건 > 예산 ${limit}(허용 ${allowed})`);
    }
  }

  for (const col of TIME_CACHED_COLLECTIONS) {
    const n = timeCachedTotals[col] ?? 0;
    if (n > TIME_CACHED_CAPS[col]) errors.push(`시간 캐시 컬렉션 합계 ${col} ${n}건 > 상한 ${TIME_CACHED_CAPS[col]}`);
  }
  for (const pathKey of Object.keys(budget)) {
    if (reads[pathKey] === undefined) errors.push(`측정 결과에 없는 경로: ${pathKey}`);
  }
  return { pass: errors.length === 0, errors };
}

export function initBudget(facts, budgetPath) {
  if (fs.existsSync(budgetPath)) {
    const raw = fs.readFileSync(budgetPath, "utf8").trim();
    if (raw && raw !== "{}") {
      try {
        if (Object.keys(JSON.parse(raw)).length > 0) throw new Error("예산 파일이 이미 설정되어 있습니다 (초기화 불가)");
      } catch (e) {
        if (e.message.includes("초기화 불가")) throw e;
      }
    }
  }
  const reads = facts.ux?.reads;
  if (!reads || typeof reads !== "object" || Object.keys(reads).length === 0) {
    throw new Error("측정된 화면별 읽기 수(facts.ux.reads)가 없습니다");
  }
  const newBudget = {};
  for (const [pathKey, data] of Object.entries(reads)) newBudget[pathKey] = getEffectiveReadCount(data);
  fs.mkdirSync(path.dirname(budgetPath), { recursive: true });
  fs.writeFileSync(budgetPath, JSON.stringify(newBudget, null, 2) + "\n", "utf8");
  return newBudget;
}

export function updateBaseline(facts, budgetPath) {
  if (!fs.existsSync(budgetPath)) throw new Error("예산 파일이 없습니다");
  const raw = fs.readFileSync(budgetPath, "utf8").trim();
  const budget = JSON.parse(raw || "{}");
  if (Object.keys(budget).length === 0) throw new Error("예산 파일이 비어 있습니다");
  const reads = facts.ux?.reads;
  if (!reads || typeof reads !== "object") throw new Error("측정된 화면별 읽기 수(facts.ux.reads)가 없습니다");

  let updatedCount = 0;
  for (const [pathKey, data] of Object.entries(reads)) {
    if (budget[pathKey] !== undefined) {
      const current = getEffectiveReadCount(data);
      if (current < budget[pathKey]) {
        budget[pathKey] = current;
        updatedCount++;
      }
    }
  }
  fs.writeFileSync(budgetPath, JSON.stringify(budget, null, 2) + "\n", "utf8");
  return { budget, updatedCount };
}

export async function checkReadBudgetGate(baseDir = defaultBaseDir, factsRel = DEFAULT_FACTS_REL, budgetRel = DEFAULT_BUDGET_REL) {
  const gateName = "화면별 Firestore 읽기 예산 (reads-budget)";
  const factsPath = path.isAbsolute(factsRel) ? factsRel : path.resolve(baseDir, factsRel);
  const budgetPath = path.isAbsolute(budgetRel) ? budgetRel : path.resolve(baseDir, budgetRel);

  if (!fs.existsSync(factsPath)) return { name: gateName, pass: false, error: `점검 결과 파일 없음: ${factsRel}` };
  let facts;
  try {
    facts = JSON.parse(fs.readFileSync(factsPath, "utf8"));
  } catch (err) {
    return { name: gateName, pass: false, error: `점검 결과 파싱 실패: ${err.message}` };
  }
  let budget = {};
  if (fs.existsSync(budgetPath)) {
    try { budget = JSON.parse(fs.readFileSync(budgetPath, "utf8")); } catch {}
  }
  const result = judgeReadBudget(facts, budget, baseDir);
  if (!result.pass) return { name: gateName, pass: false, error: result.errors.join("; ") };
  return { name: gateName, pass: true };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const budgetPath = path.resolve(defaultBaseDir, DEFAULT_BUDGET_REL);
  const factsPath = path.resolve(defaultBaseDir, DEFAULT_FACTS_REL);

  if (args.includes("--init")) {
    const facts = JSON.parse(fs.readFileSync(factsPath, "utf8"));
    initBudget(facts, budgetPath);
    console.log(`✅ [check-read-budget] 초기 예산 생성 완료: ${budgetPath}`);
    process.exit(0);
  }
  if (args.includes("--update-baseline")) {
    const facts = JSON.parse(fs.readFileSync(factsPath, "utf8"));
    const { updatedCount } = updateBaseline(facts, budgetPath);
    console.log(`✅ [check-read-budget] 기준선 갱신 완료: ${updatedCount}개 경로 예산 감축`);
    process.exit(0);
  }

  const res = await checkReadBudgetGate(defaultBaseDir);
  if (res.pass) {
    console.log(`✅ [check-read-budget] PASS: ${res.name}`);
    process.exit(0);
  } else {
    console.error(`❌ [check-read-budget] FAIL: ${res.name}\n${res.error}`);
    process.exit(1);
  }
}
