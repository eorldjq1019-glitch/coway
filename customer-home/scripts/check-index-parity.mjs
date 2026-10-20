/**
 * check-index-parity.mjs
 * ─────────────────────────────────────────────────────────────────────────
 * server/db/**·server/routers/** 에서 복합 정렬·필터 조합을 뽑아
 * firestore.indexes.json 에 대응 인덱스(방향 포함)가 없으면 FAIL.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWLIST = [
  { collection: "referralCodes", fields: ["code", "enabled"], reason: "동적 분기" },
  { collection: "consultationRequests", fields: ["leadStage", "slaDueAt"], reason: "동적 분기" },
];

const EQUALITY_OPS = new Set(["==", "array-contains", "in", "array-contains-any"]);
const RANGE_OPS = new Set([">=", "<=", ">", "<", "!=", "not-in"]);

function walkTs(dir) {
  if (!fs.existsSync(dir)) return [];
  const res = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".") || e.name === "node_modules") continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) res.push(...walkTs(full));
    else if (e.isFile() && e.name.endsWith(".ts") && !e.name.endsWith(".test.ts") && !e.name.endsWith(".spec.ts")) res.push(full);
  }
  return res;
}

export function parseChainedMethods(src, startIdx) {
  let i = startIdx;
  const methods = [];
  while (i < src.length) {
    while (i < src.length && /\s/.test(src[i])) i++;
    if (src[i] !== ".") break;
    const m = /^\.([a-zA-Z0-9_$]+)\s*\(/.exec(src.slice(i));
    if (!m) break;
    let argStart = i + m[0].length, depth = 1, j = argStart, inQuote = null;
    while (j < src.length && depth > 0) {
      const c = src[j];
      if (inQuote) {
        if (c === "\\") { j += 2; continue; }
        if (c === inQuote) inQuote = null;
      } else {
        if (c === '"' || c === "'") inQuote = c;
        else if (c === "(") depth++;
        else if (c === ")") depth--;
      }
      j++;
    }
    if (depth === 0) {
      methods.push({ name: m[1], args: src.slice(argStart, j - 1) });
      i = j;
    } else break;
  }
  return { methods, endIdx: i };
}

export function extractIndexRequirements(filePath, sourceCode) {
  const content = (sourceCode !== undefined ? sourceCode : fs.readFileSync(filePath, "utf-8")).replace(/\r\n/g, "\n");
  const relFile = path.basename(filePath);
  const regex = /(?:tx\.get\s*\(\s*)?(?:[a-zA-Z0-9_$]+\s*\.)?collection(?:Group)?\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  const requirements = [];
  let m;
  while ((m = regex.exec(content)) !== null) {
    const line = content.slice(0, m.index).split("\n").length;
    const collection = m[1];
    const { methods } = parseChainedMethods(content, m.index + m[0].length);
    const E = [], R = [], O = [];
    for (const meth of methods) {
      if (meth.name === "where") {
        const wm = /^\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]/.exec(meth.args);
        if (wm) {
          const [, f, op] = wm;
          if (EQUALITY_OPS.has(op)) { if (!E.includes(f)) E.push(f); }
          else if (RANGE_OPS.has(op)) { if (!R.includes(f)) R.push(f); }
        }
      } else if (meth.name === "orderBy") {
        const om = /^\s*['"]([^'"]+)['"](?:\s*,\s*['"](asc|desc|ASC|DESC)['"])?/.exec(meth.args);
        if (om) O.push({ field: om[1], dir: (om[2] || "asc").toLowerCase() });
      }
    }
    if ((E.length > 0 && (R.length > 0 || O.length > 0)) || O.length >= 2) {
      const fields = [...E];
      let direction = "asc";
      if (O.length > 0) {
        for (const o of O) if (!fields.includes(o.field)) fields.push(o.field);
        direction = O[O.length - 1].dir;
      } else if (R.length > 0) {
        for (const r of R) if (!fields.includes(r)) fields.push(r);
      }
      requirements.push({ collection, fields, direction, file: relFile, line });
    }
  }
  return requirements;
}

export function hasMatchingIndex(definedIndexes, req) {
  return definedIndexes.some((idx) => {
    if (idx.collectionGroup !== req.collection) return false;
    const idxFields = (idx.fields || []).map((f) => f.fieldPath);
    if (idxFields.length !== req.fields.length || !req.fields.every((f) => idxFields.includes(f))) return false;
    const lastField = (idx.fields || [])[idx.fields.length - 1];
    if (!lastField) return false;
    return (lastField.order === "DESCENDING" ? "desc" : "asc") === req.direction.toLowerCase();
  });
}

function loadBaseline(baseDir) {
  const p = path.resolve(baseDir, "scripts/harness/index-parity-baseline.json");
  if (!fs.existsSync(p)) return { path: p, violations: [], exists: false };
  try {
    const data = JSON.parse(fs.readFileSync(p, "utf-8"));
    return { path: p, violations: Array.isArray(data.violations) ? data.violations : [], exists: true };
  } catch { return { path: p, violations: [], exists: false }; }
}

export function checkIndexParity(baseDir, options = {}) {
  const indexesPath = path.resolve(baseDir, "..", "firestore.indexes.json");
  if (!fs.existsSync(indexesPath)) return { pass: false, error: `firestore.indexes.json 없음: ${indexesPath}` };
  const definedIndexes = JSON.parse(fs.readFileSync(indexesPath, "utf-8")).indexes || [];
  const files = [...walkTs(path.resolve(baseDir, "server/db")), ...walkTs(path.resolve(baseDir, "server/routers"))];
  const allReqs = files.flatMap((f) => extractIndexRequirements(f));
  const deduped = [], seen = new Set();
  for (const r of allReqs) {
    const k = `${r.file}:${r.line}:${r.collection}:${r.fields.join(",")}:${r.direction}`;
    if (!seen.has(k)) { seen.add(k); deduped.push(r); }
  }
  const missing = [];
  for (const req of deduped) {
    if (ALLOWLIST.some((a) => a.collection === req.collection && req.fields.every((f) => a.fields.includes(f)))) continue;
    if (!hasMatchingIndex(definedIndexes, req)) missing.push(`${req.file}:${req.line} ${req.collection} ${req.fields.join(",")}:${req.direction} 필요`);
  }
  const baseline = loadBaseline(baseDir);
  if (options.init) {
    if (!baseline.exists || baseline.violations.length === 0) {
      fs.writeFileSync(baseline.path, JSON.stringify({ _comment: "인덱스 정합 위반 baseline 래칫 (새 위반 추가 방지)", violations: missing }, null, 2));
    }
    return { pass: true, missing, baselineUpdated: true };
  }
  if (options.updateBaseline) {
    const ratcheted = baseline.violations.filter((v) => missing.includes(v));
    fs.writeFileSync(baseline.path, JSON.stringify({ _comment: "인덱스 정합 위반 baseline 래칫 (새 위반 추가 방지)", violations: ratcheted }, null, 2));
    return { pass: true, missing, baselineUpdated: true };
  }
  const newViolations = missing.filter((v) => !baseline.violations.includes(v));
  if (newViolations.length > 0) {
    return { pass: false, error: `누락 인덱스 ${newViolations.length}건:\n  - ${newViolations.join("\n  - ")}`, missing: newViolations, checked: deduped.length };
  }
  return { pass: true, checked: deduped.length };
}

export function checkIndexParityGate(baseDir) {
  try {
    const res = checkIndexParity(baseDir);
    return { name: "쿼리-인덱스 정합 게이트 (check-index-parity)", pass: res.pass, ...(res.pass ? {} : { error: res.error }) };
  } catch (err) {
    return { name: "쿼리-인덱스 정합 게이트 (check-index-parity)", pass: false, error: err.message };
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const baseDir = path.resolve(__dirname, "..");
  const init = process.argv.includes("--init");
  const updateBaseline = process.argv.includes("--update-baseline");
  const result = checkIndexParity(baseDir, { init, updateBaseline });
  if (result.pass) {
    console.log(`✅ [PASS] 쿼리-인덱스 정합 (${result.checked ?? 0}개 복합 쿼리 확인)`);
    process.exit(0);
  } else {
    console.error(`❌ [FAIL] ${result.error}`);
    process.exit(1);
  }
}
