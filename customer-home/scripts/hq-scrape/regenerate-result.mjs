import fs from "node:fs";
import path from "node:path";
import { extractDetailFromApi } from "./extractDetail.mjs";

const args = process.argv.slice(2);
function getArg(flag, def = undefined) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : def;
}

const cacheDir = getArg("--cache");
const basePath = getArg("--base");
const outPath = getArg("--out");

if (!cacheDir || !basePath || !outPath) {
  console.error("사용법: node scripts/hq-scrape/regenerate-result.mjs --cache <dir> --base <result.json> --out <json>");
  process.exit(1);
}

if (!fs.existsSync(basePath)) {
  console.error(`[오류] 기본 결과 파일이 없습니다: ${basePath}`);
  process.exit(1);
}

const rawData = JSON.parse(fs.readFileSync(basePath, "utf8"));
const matched = rawData.matched || {};

const summary = [];
const zeroProducts = [];
let replacedCount = 0;
let keptBaseCount = 0;
let totalBefore = 0;
let totalAfter = 0;

for (const [id, prod] of Object.entries(matched)) {
  const prdno = prod.prdno;
  const beforeCount = Array.isArray(prod.detailImages) ? prod.detailImages.length : 0;
  totalBefore += beforeCount;

  const cacheFile = path.join(cacheDir, `api_${prdno}.json`);
  let extracted = [];
  let hasCache = false;

  if (fs.existsSync(cacheFile)) {
    hasCache = true;
    try {
      const apiJson = JSON.parse(fs.readFileSync(cacheFile, "utf8"));
      extracted = extractDetailFromApi(apiJson);
    } catch (err) {
      console.warn(`[경고] 캐시 파싱 실패 (${prdno}):`, err?.message || err);
    }
  }

  if (hasCache && extracted.length > 0) {
    prod.detailImages = extracted;
    totalAfter += extracted.length;
    replacedCount++;
    summary.push({ id, prdno, status: "replaced", before: beforeCount, after: extracted.length });
  } else {
    totalAfter += beforeCount;
    keptBaseCount++;
    const reason = !hasCache ? "cache_missing" : "extracted_zero";
    summary.push({ id, prdno, status: "kept_base", reason, before: beforeCount, after: beforeCount });
  }

  const finalCount = Array.isArray(prod.detailImages) ? prod.detailImages.length : 0;
  if (finalCount === 0) {
    zeroProducts.push({ id, prdno });
  }
}

const outDir = path.dirname(path.resolve(process.cwd(), outPath));
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(rawData, null, 2), "utf8");

console.log("=== SCR3 재생성 결과 요약 ===");
console.log(`대상 상품 수: ${Object.keys(matched).length}`);
console.log(`교체 완료(replaced): ${replacedCount}개`);
console.log(`기존 유지(kept_base): ${keptBaseCount}개`);
console.log(`전체 이미지 장수: ${totalBefore}장 -> ${totalAfter}장 (순증: +${totalAfter - totalBefore}장)`);
console.log(`0장 상품 목록 (${zeroProducts.length}개):`, zeroProducts.length > 0 ? zeroProducts : "없음");

const keyPrdnos = [229, 194, 9, 100, 101, 110];
console.log("--- 핵심 6개 상품 전/후 비교 ---");
for (const p of keyPrdnos) {
  const item = summary.find(s => s.prdno === p);
  if (item) {
    console.log(`prdno ${p} (${item.id}): ${item.before}장 -> ${item.after}장 (${item.status})`);
  }
}
