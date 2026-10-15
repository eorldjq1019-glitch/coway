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
  console.log(`사용법: node scripts/apply-official-types.mjs --input <json> --project <id> [options]

옵션:
  --input <file>     OF5A 크롤링 결과 JSON 파일 경로 (필수)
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
const { buildTypeOptionsDoc } = await import("./officialTypeDocs.mjs");

const snap = await firestore.collection("products").get();
const productsMap = new Map();
for (const doc of snap.docs) {
  productsMap.set(doc.id, doc.data() || {});
}

const officialProducts = officialData?.products || {};
let targetProductCount = 0;
let multipleTypesCount = 0;
let hasManualsCount = 0;
let zeroMatchTypesCount = 0;
const zeroMatchExamples = [];
const preparedDocs = new Map();

for (const [ourId, officialProd] of Object.entries(officialProducts)) {
  if (!productsMap.has(ourId)) continue;
  const docData = productsMap.get(ourId);
  const variants = Array.isArray(docData.variants) ? docData.variants : [];
  const { typeOptions, manuals } = buildTypeOptionsDoc(officialProd, variants);

  targetProductCount++;
  if (typeOptions.length >= 2) multipleTypesCount++;
  if (manuals.length > 0) hasManualsCount++;

  for (const opt of typeOptions) {
    if (opt.variantModelCodes.length === 0) {
      zeroMatchTypesCount++;
      if (zeroMatchExamples.length < 5) {
        zeroMatchExamples.push({
          productId: ourId,
          typeLabel: opt.typeLabel,
          officialCodes: opt.officialModelCodes,
        });
      }
    }
  }

  preparedDocs.set(ourId, { typeOptions, manuals });
}

console.log(`[apply-official-types] Mode: ${isApply ? "APPLY" : "DRY-RUN"}, Project: ${project}`);
console.log(`[apply-official-types] 대상 제품 수: ${targetProductCount}`);
console.log(`[apply-official-types] 타입 2개 이상 제품 수: ${multipleTypesCount}`);
console.log(`[apply-official-types] 설명서 있는 제품 수: ${hasManualsCount}`);
console.log(`[apply-official-types] 색상 매칭 0개인 타입 수: ${zeroMatchTypesCount}`);
if (zeroMatchExamples.length > 0) {
  console.log(`[apply-official-types] 색상 매칭 0개 예시 (최대 5개):`);
  for (const ex of zeroMatchExamples) {
    console.log(`  - [${ex.productId}] 타입: ${ex.typeLabel ?? "없음"}, 공식코드: ${ex.officialCodes.join(", ")}`);
  }
}

if (!isApply) {
  console.log(`[apply-official-types] DRY-RUN 완료: 쓰기 0건. 실제 적용 시 --apply 플래그를 사용하세요.`);
  process.exit(0);
}

const { assertSeedTarget } = await import("../server/db/catalogSeedGuard.ts");
assertSeedTarget({ emulatorHost, allowProd });

const backupDir = path.join(__dirname, ".seed-backup");
if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true });
}

const backupData = [];
for (const [id, data] of productsMap.entries()) {
  if (preparedDocs.has(id)) {
    backupData.push({
      id,
      typeOptions: data.typeOptions ?? null,
      manuals: data.manuals ?? null,
      typeOptionsSource: data.typeOptionsSource ?? null,
    });
  }
}

const nowStr = new Date().toISOString().replace(/[:.]/g, "-");
const backupPath = path.join(backupDir, `products-types-${nowStr}.json`);
fs.writeFileSync(backupPath, JSON.stringify(backupData, null, 2), "utf-8");
console.log(`[apply-official-types] 대상 문서 백업 완료: ${backupPath} (${backupData.length}건)`);

const collectedAt = officialData?.collectedAt || new Date().toISOString();
const appliedAt = new Date().toISOString();

for (const [id, { typeOptions, manuals }] of preparedDocs.entries()) {
  await firestore.collection("products").doc(id).set(
    {
      typeOptions,
      manuals,
      typeOptionsSource: { collectedAt, appliedAt },
    },
    { merge: true }
  );
}
console.log(`[apply-official-types] 적용 완료: ${preparedDocs.size}건 업데이트`);

const afterSnap = await firestore.collection("products").get();
let countWithTypeOptions = 0;
for (const doc of afterSnap.docs) {
  if (!preparedDocs.has(doc.id)) continue;
  const d = doc.data() || {};
  if (Array.isArray(d.typeOptions) && d.typeOptions.length > 0) {
    countWithTypeOptions++;
  }
}

console.log(`[apply-official-types] 재조회: typeOptions 길이 > 0 인 제품 수: ${countWithTypeOptions}`);
