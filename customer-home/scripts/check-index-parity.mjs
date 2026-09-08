/**
 * check-index-parity.mjs
 * ─────────────────────────────────────────────────────────────────────────
 * server/db/**·server/routers/** 에서 복합 정렬·필터 조합을 뽑아
 * firestore.indexes.json에 대응 인덱스가 없으면 FAIL.
 *
 * 규칙:
 *   1. .orderBy( 2회 이상 연쇄  → 복합 orderBy 필요
 *   2. .where(...).orderBy(...)  → equality + range 복합 필요
 * 자동 추출이 어려운 동적 쿼리는 ALLOWLIST에 명시 (이유 주석 필수).
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ─── 허용 목록 ──────────────────────────────────────────────────────────────
// 동적으로 컬럼이 결정되거나 단일 쿼리가 아닌 로직 등으로 자동 추출이 불가한 쿼리.
// 각 항목마다 reason 주석 필수.
const ALLOWLIST = [
  {
    // listReferralCodes 에서 code+enabled 필터: 런타임 조건이 분기로 split되어
    // 정적 분석으로는 복합 쿼리인지 판별 불가 — indexes.json에 별도 정의됨.
    collection: "referralCodes",
    fields: ["code", "enabled"],
    reason: "code+enabled 필터는 runtime-branch 분기로 정적 추출 불가; firestore.indexes.json 등록됨",
  },
  {
    // consultationRequests leadStage+slaDueAt: 동적 조건 분기로 정적 추출 불가.
    collection: "consultationRequests",
    fields: ["leadStage", "slaDueAt"],
    reason: "동적 조건 분기로 정적 추출 불가; firestore.indexes.json 등록됨",
  },
];

// ─── 유틸 ────────────────────────────────────────────────────────────────────
function walkTs(dir) {
  if (!fs.existsSync(dir)) return [];
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...walkTs(full));
    else if (
      entry.isFile() &&
      entry.name.endsWith(".ts") &&
      !entry.name.endsWith(".test.ts") &&
      !entry.name.endsWith(".spec.ts")
    ) {
      result.push(full);
    }
  }
  return result;
}

/**
 * 파일 내에서 복합 인덱스가 필요한 쿼리 패턴을 추출합니다.
 * 반환: Array<{ collection: string, fields: string[], file: string }>
 */
function extractIndexRequirements(filePath) {
  const src = fs.readFileSync(filePath, "utf-8").replace(/\r\n/g, "\n");
  const requirements = [];
  const relFile = path.basename(filePath);

  // 패턴 1: 같은 쿼리 체인에서 .orderBy() 2회 이상
  // 컬렉션 이름 + 뒤따르는 orderBy 체인 추출
  const chainRegex =
    /\.collection\(\s*['"]([^'"]+)['"]\s*\)((?:\s*(?:\.\w+\([^)]*\)|\.\w+\[[^\]]*\]))*)/g;
  let m;
  while ((m = chainRegex.exec(src)) !== null) {
    const collection = m[1];
    const chain = m[2];

    // orderBy 필드 목록
    const orderBys = [...chain.matchAll(/\.orderBy\(\s*['"]([^'"]+)['"]/g)].map((x) => x[1]);
    // where 필드 목록
    const wheres = [...chain.matchAll(/\.where\(\s*['"]([^'"]+)['"]/g)].map((x) => x[1]);

    const needsComposite =
      orderBys.length >= 2 ||
      (wheres.length >= 1 && orderBys.some((o) => !wheres.includes(o)));

    if (needsComposite && collection) {
      const fields = [...new Set([...wheres, ...orderBys])];
      requirements.push({ collection, fields, file: relFile });
    }
  }

  return requirements;
}

function isAllowlisted(req) {
  return ALLOWLIST.some(
    (a) =>
      a.collection === req.collection &&
      req.fields.every((f) => a.fields.includes(f))
  );
}

function hasIndex(definedIndexes, req) {
  return definedIndexes.some((idx) => {
    if (idx.collectionGroup !== req.collection) return false;
    const idxFields = (idx.fields || []).map((f) => f.fieldPath);
    return req.fields.every((f) => idxFields.includes(f));
  });
}

// ─── 메인 로직 ───────────────────────────────────────────────────────────────
export function checkIndexParity(baseDir) {
  const rootDir = path.resolve(baseDir, "..");
  const indexesPath = path.resolve(rootDir, "firestore.indexes.json");

  if (!fs.existsSync(indexesPath)) {
    return { pass: false, error: `firestore.indexes.json 없음: ${indexesPath}` };
  }

  const definedIndexes = JSON.parse(fs.readFileSync(indexesPath, "utf-8")).indexes || [];

  const serverDbDir = path.resolve(baseDir, "server", "db");
  const serverRoutersDir = path.resolve(baseDir, "server", "routers");
  const files = [...walkTs(serverDbDir), ...walkTs(serverRoutersDir)];

  const allReqs = [];
  for (const f of files) {
    try {
      allReqs.push(...extractIndexRequirements(f));
    } catch {
      // 파일 읽기 실패는 무시
    }
  }

  // 중복 제거
  const seen = new Set();
  const deduped = [];
  for (const r of allReqs) {
    const key = `${r.collection}:${r.fields.sort().join(",")}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(r);
    }
  }

  const missing = [];
  for (const req of deduped) {
    if (isAllowlisted(req)) continue;
    if (!hasIndex(definedIndexes, req)) {
      missing.push(`${req.collection} → [${req.fields.join(", ")}] (${req.file})`);
    }
  }

  if (missing.length > 0) {
    return {
      pass: false,
      error: `누락 인덱스 ${missing.length}건:\n  - ${missing.join("\n  - ")}`,
      missing,
    };
  }

  return { pass: true, checked: deduped.length };
}

export function checkIndexParityGate(baseDir) {
  try {
    const res = checkIndexParity(baseDir);
    return {
      name: "쿼리-인덱스 정합 게이트 (check-index-parity)",
      pass: res.pass,
      ...(res.pass ? {} : { error: res.error }),
    };
  } catch (err) {
    return {
      name: "쿼리-인덱스 정합 게이트 (check-index-parity)",
      pass: false,
      error: err.message,
    };
  }
}

// CLI 직접 실행
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const baseDir = path.resolve(__dirname, "..");
  const result = checkIndexParity(baseDir);
  if (result.pass) {
    console.log(`✅ [PASS] 쿼리-인덱스 정합 (${result.checked}개 복합 쿼리 확인)`);
    process.exit(0);
  } else {
    console.error(`❌ [FAIL] ${result.error}`);
    process.exit(1);
  }
}
