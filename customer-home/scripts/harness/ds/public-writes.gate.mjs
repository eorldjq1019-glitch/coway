import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { scanPublicWrites } from "../../ds/scan-public-writes.mjs";
import { compareRows } from "../../ds/scan/rows.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const name = "ds-public-writes (공개 쓰기 전수표)";

export const ALLOWED_CLASSES = [
  "접수함",
  "읽기 전용(안내)",
  "읽기 전용(무음)",
  "읽기 전용",
  "생략",
  "생략(흡수)",
  "생략(무음)",
  "해당 없음",
  "해당 없음(관리자)",
  "읽기 계속 + 쓰기 분리",
  "확인 필요",
];

export const BEST_EFFORT_REQUIRED_CLASSES = [
  "읽기 계속 + 쓰기 분리",
  "생략(흡수)",
  "생략(무음)",
];

export async function checkPublicWritesGate(baseDir, opts = {}) {
  const jsonPath = path.join(baseDir, "docs", "design", "dual-store", "public-writes.json");
  if (!fs.existsSync(jsonPath)) {
    return { name, pass: false, error: `public-writes.json 파일이 존재하지 않습니다: ${jsonPath}` };
  }

  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  } catch (err) {
    return { name, pass: false, error: `JSON 파싱 실패: ${err.message}` };
  }

  const violations = [];
  const rows = doc.rows || [];
  const meta = doc.meta || {};
  const pending = doc.pending || { bestEffort: [], contextReads: [] };
  const reviewedUnresolved = meta.reviewedUnresolved || [];
  const allowedDuplicates = meta.allowedDuplicates || [];
  const rowMap = new Map(rows.map((r) => [r.id, r]));

  // 1. 분류(class) 및 bestEffort 검사
  let provCount = 0;
  for (const r of rows) {
    if (!r.class || !r.class.trim()) {
      violations.push(`${r.id}: class 누락 (분류 없음)`);
    } else if (!ALLOWED_CLASSES.includes(r.class)) {
      violations.push(`${r.id}: 허용 어휘 밖 class (${r.class})`);
    }
    if (r.provisional) provCount++;

    const isReqClass = BEST_EFFORT_REQUIRED_CLASSES.includes(r.class);
    const inPending = (pending.bestEffort || []).includes(r.id);
    if (isReqClass) {
      if (!r.viaBestEffort && !inPending) {
        violations.push(`${r.id}: bestEffortWrite 미경유 및 pending.bestEffort 누락`);
      } else if (r.viaBestEffort && inPending) {
        violations.push(`${r.id}: 이미 viaBestEffort=true 인데 pending.bestEffort 에 잔존 (낡은 항목)`);
      }
    }

    // unresolved 검사
    if (r.unresolved && r.unresolved.length > 0) {
      for (const unres of r.unresolved) {
        const review = reviewedUnresolved.find((ru) => ru.id === r.id && ru.call === unres);
        if (!review || !review.reason || !review.reason.trim()) {
          violations.push(`${r.id}: 미해결 unresolved 호출 (${unres}) — reviewedUnresolved 에 유효한 reason 필요`);
        }
      }
    }
  }

  // 2. provisionalMax 검사
  const provMax = meta.provisionalMax ?? 0;
  if (provCount > provMax) {
    violations.push(`provisional 개수 초과 (${provCount}개 > provisionalMax: ${provMax})`);
  }

  // 3. reviewedUnresolved 낡음 검사
  for (const ru of reviewedUnresolved) {
    const row = rowMap.get(ru.id);
    if (!row || !row.unresolved || !row.unresolved.includes(ru.call)) {
      violations.push(`reviewedUnresolved 낡은 항목 (${ru.id}#${ru.call})`);
    }
  }

  // 4. allowedDuplicates 검사
  const methodPathMap = new Map();
  for (const r of rows) {
    if (r.id.startsWith("express:")) {
      const match = r.id.match(/^express:[^:]+:([A-Z]+)\s+([^@]+)@/);
      if (match) {
        const mpKey = `${match[1]} ${match[2]}`;
        methodPathMap.set(mpKey, (methodPathMap.get(mpKey) || 0) + 1);
      }
    }
  }
  for (const [mp, count] of methodPathMap) {
    if (count > 1) {
      const [method, pathStr] = mp.split(" ");
      const isAllowed = allowedDuplicates.some((ad) => ad.method === method && ad.path === pathStr && ad.reason?.trim());
      if (!isAllowed) {
        violations.push(`중복 등록된 express 라우트 (${mp}, ${count}곳) — allowedDuplicates 에 이유 필요`);
      }
    }
  }
  for (const ad of allowedDuplicates) {
    const count = methodPathMap.get(`${ad.method} ${ad.path}`) || 0;
    if (count <= 1) {
      violations.push(`allowedDuplicates 낡은 항목 (${ad.method} ${ad.path})`);
    }
  }

  // 5. contextReads 검사
  for (const cr of doc.contextReads || []) {
    const inPending = (pending.contextReads || []).includes(cr.id);
    if (!cr.wrappedBy && !inPending) {
      violations.push(`${cr.id}: withReadDeadline 미적용 및 pending.contextReads 누락`);
    } else if (cr.wrappedBy && inPending) {
      violations.push(`${cr.id}: 이미 withReadDeadline 적용인데 pending.contextReads 에 잔존 (낡은 항목)`);
    }
  }

  // 6. 실측 코드와 JSON 비교 (opts.skipScanDiff !== true)
  if (!opts.skipScanDiff) {
    const repoRoot = path.resolve(baseDir, "..");
    const { rows: liveRows } = await scanPublicWrites({ repoRoot });
    const diffs = compareRows(liveRows, rows);
    for (const d of diffs) violations.push(`구조 불일치: ${d}`);
  }

  if (violations.length > 0) {
    return {
      name,
      pass: false,
      error: `public-writes 검증 위반 (${violations.length}건):\n  ` + violations.join("\n  "),
      violations,
    };
  }

  return { name, pass: true, count: rows.length };
}

export const run = checkPublicWritesGate;

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const projectRoot = path.resolve(__dirname, "..", "..", "..");
  checkPublicWritesGate(projectRoot).then((res) => {
    if (res.pass) {
      console.log(`✅ [PASS] ${res.name} 검증 완료 (${res.count}개 행)`);
      process.exit(0);
    } else {
      console.error(`❌ [FAIL] ${res.name} 위반:\n${res.error}`);
      process.exit(1);
    }
  }).catch((err) => {
    console.error("게이트 실행 중 에러:", err);
    process.exit(1);
  });
}
