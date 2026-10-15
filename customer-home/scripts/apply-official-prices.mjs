#!/usr/bin/env node
import { register } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const loaderCode = `
export async function resolve(specifier, context, nextResolve) {
  try { return await nextResolve(specifier, context); }
  catch (err) {
    if (specifier.endsWith(".js")) {
      try { return await nextResolve(specifier.slice(0, -3) + ".ts", context); } catch {}
    }
    throw err;
  }
}
`;
register(`data:text/javascript;base64,${Buffer.from(loaderCode).toString("base64")}`, import.meta.url);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);

if (args.includes("--help") || args.includes("-h")) {
  console.log(`사용법: node scripts/apply-official-prices.mjs --input <json> --project <id> [options]

옵션:
  --input <file>     OF1 크롤링 결과 JSON 파일 경로 (필수)
  --project <id>     Firestore 프로젝트 ID (필수)
  --apply            실제 DB 반영 (기본값: dry-run 미리보기)
  --allow-prod       운영 환경 반영 허용 플래그
  --help, -h         도움말 출력
`);
  process.exit(0);
}

const inputIdx = args.indexOf("--input");
if (inputIdx === -1 || !args[inputIdx + 1]) {
  console.error("Error: --input <json> is required");
  process.exit(1);
}
const inputPath = args[inputIdx + 1];

const projectIdx = args.indexOf("--project");
if (projectIdx === -1 || !args[projectIdx + 1]) {
  console.error("Error: --project <projectId> is required");
  process.exit(1);
}
const project = args[projectIdx + 1];

const isApply = args.includes("--apply");
const allowProd = args.includes("--allow-prod");
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;

if (!fs.existsSync(inputPath)) {
  console.error(`Error: 입력 파일이 존재하지 않습니다: ${inputPath}`);
  process.exit(1);
}

let officialData;
try {
  officialData = JSON.parse(fs.readFileSync(inputPath, "utf-8"));
} catch (e) {
  console.error(`Error: 입력 JSON 파싱 실패: ${e.message}`);
  process.exit(1);
}

const { firestore } = await import("../server/_core/firestore.js");
const { buildOfficialPriceCsv } = await import("./officialPriceCsv.mjs");
const { importPriceTablesCsv } = await import("../server/db/pricingBulk.ts");

const snap = await firestore.collection("products").get();
const skipIds = new Set();
const nameById = {};

for (const doc of snap.docs) {
  const data = doc.data() || {};
  if (data.name) {
    nameById[doc.id] = data.name;
  }
  const pt = data.priceTable;
  if (pt && pt.cells && typeof pt.cells === "object") {
    let hasValidFee = false;
    for (const cell of Object.values(pt.cells)) {
      if (cell && typeof cell.monthlyFee === "number" && cell.monthlyFee > 0) {
        hasValidFee = true;
        break;
      }
    }
    if (hasValidFee) {
      skipIds.add(doc.id);
    }
  }
}

const { csv, rows, skipped } = buildOfficialPriceCsv(officialData, { skipIds, nameById });

const previewResult = await importPriceTablesCsv(csv, true, "official-sync");

const skippedReasons = {};
for (const s of skipped) {
  skippedReasons[s.reason] = (skippedReasons[s.reason] || 0) + 1;
}

console.log(`[apply-official-prices] Mode: ${isApply ? "APPLY" : "DRY-RUN"}, Project: ${project}`);
console.log(`[apply-official-prices] 생성된 유효 행 수: ${rows.length}`);
console.log(`[apply-official-prices] 대상 제품 수 (affectedProducts): ${previewResult.affectedProducts.length}`);
console.log(`[apply-official-prices] 건너뛴 제품 수: ${skipped.length}`);
for (const [reason, count] of Object.entries(skippedReasons)) {
  console.log(`  - ${reason}: ${count}건`);
}

if (previewResult.invalidRows.length > 0) {
  console.error(`[apply-official-prices] 유효하지 않은 행 (${previewResult.invalidRows.length}건):`);
  for (const inv of previewResult.invalidRows) {
    console.error(`  - [행 ${inv.rowNum}] ${inv.reason}`);
  }
} else {
  console.log(`[apply-official-prices] 유효하지 않은 행: 0건 (검증 통과)`);
}

if (!isApply) {
  console.log(`[apply-official-prices] DRY-RUN 완료: 쓰기 0건. 실제 적용 시 --apply 플래그를 사용하세요.`);
  process.exit(0);
}

const { assertSeedTarget } = await import("../server/db/catalogSeedGuard.ts");
assertSeedTarget({ emulatorHost, allowProd });

if (previewResult.invalidRows.length > 0) {
  console.error(`[apply-official-prices] 유효하지 않은 행이 있어 적용을 중단합니다.`);
  process.exit(1);
}

const backupDir = path.join(__dirname, ".seed-backup");
if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true });
}

const targetSnap = await firestore.collection("products").get();
const backupData = [];
const affectedSet = new Set(previewResult.affectedProducts);
for (const doc of targetSnap.docs) {
  if (affectedSet.has(doc.id)) {
    backupData.push({ id: doc.id, ...doc.data() });
  }
}

const nowStr = new Date().toISOString().replace(/[:.]/g, "-");
const backupPath = path.join(backupDir, `products-prices-${nowStr}.json`);
fs.writeFileSync(backupPath, JSON.stringify(backupData, null, 2), "utf-8");
console.log(`[apply-official-prices] 대상 제품 문서 백업 완료: ${backupPath} (${backupData.length}건)`);

const applyResult = await importPriceTablesCsv(csv, false, "official-sync");
console.log(`[apply-official-prices] 적용 완료: 신규 셀 ${applyResult.newCellsCount}, 변경 셀 ${applyResult.changedCellsCount}`);

const afterSnap = await firestore.collection("products").get();
let populatedCount = 0;
for (const doc of afterSnap.docs) {
  if (!affectedSet.has(doc.id)) continue;
  const pt = doc.data()?.priceTable;
  if (pt && pt.cells && Object.keys(pt.cells).length > 0) {
    populatedCount++;
  }
}

console.log(`[apply-official-prices] 가격표 칸이 생긴 제품 수 / 대상 수: ${populatedCount} / ${affectedSet.size}`);
