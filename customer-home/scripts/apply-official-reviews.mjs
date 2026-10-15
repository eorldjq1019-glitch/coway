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

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  console.log(`Usage: node scripts/apply-official-reviews.mjs [options]
Options:
  --input <path>       공식몰 크롤링 JSON 파일 경로 (필수)
  --project <id>       Firestore 프로젝트 ID (필수)
  --apply              실제 Firestore 적용 (미지정 시 DRY-RUN)
  --allow-prod         운영 환경 쓰기 허용 플래그
  --per-product <num>  제품당 최대 후기 수 (기본값: 5)
  --help               도움말 출력`);
  process.exit(0);
}

const inputIdx = args.indexOf("--input");
const projectIdx = args.indexOf("--project");
const perProdIdx = args.indexOf("--per-product");
const isApply = args.includes("--apply");
const allowProd = args.includes("--allow-prod");

if (inputIdx === -1 || !args[inputIdx + 1]) {
  console.error("Error: --input <path> is required");
  process.exit(1);
}
if (projectIdx === -1 || !args[projectIdx + 1]) {
  console.error("Error: --project <projectId> is required");
  process.exit(1);
}

const inputPath = path.resolve(args[inputIdx + 1]);
const projectId = args[projectIdx + 1];
const perProduct = perProdIdx !== -1 && args[perProdIdx + 1] ? Number(args[perProdIdx + 1]) : 5;

if (!fs.existsSync(inputPath)) {
  console.error(`Error: input file not found at ${inputPath}`);
  process.exit(1);
}

const rawOfficial = JSON.parse(fs.readFileSync(inputPath, "utf8"));
const { firestore } = await import("../server/_core/firestore.js");
const { resolveCategoryAlias } = await import("../shared/categoryLabels.ts");
const { buildOfficialReviewDocs } = await import("./officialReviewDocs.mjs");

const prodsSnap = await firestore.collection("products").get();
const productsMap = {};
for (const doc of prodsSnap.docs) {
  const d = doc.data();
  productsMap[doc.id] = { category: resolveCategoryAlias(d.category) };
}

const { docs, skipped } = buildOfficialReviewDocs(rawOfficial, productsMap, { perProduct });
const distinctProductIds = new Set(docs.map((d) => d.data.productId));

console.log(`[apply-official-reviews] Project: ${projectId}, Mode: ${isApply ? "APPLY" : "DRY-RUN"}`);
console.log(`[apply-official-reviews] 추출 문서 수: ${docs.length}건, 대상 제품 수: ${distinctProductIds.size}개`);
console.log(`[apply-official-reviews] 건너뜀 사유:`, skipped);

if (!isApply) {
  console.log(`[apply-official-reviews] DRY-RUN 완료. 실제 쓰기는 0건입니다. (적용하려면 --apply 사용)`);
  process.exit(0);
}

const { assertSeedTarget } = await import("../server/db/catalogSeedGuard.ts");
assertSeedTarget({ emulatorHost: process.env.FIRESTORE_EMULATOR_HOST, allowProd });

const batchSize = 400;
for (let i = 0; i < docs.length; i += batchSize) {
  const chunk = docs.slice(i, i + batchSize);
  const batch = firestore.batch();
  for (const item of chunk) {
    const ref = firestore.collection("storeReviews").doc(item.id);
    const saveDoc = { ...item.data, createdAt: new Date(item.data.createdAt) };
    batch.set(ref, saveDoc, { merge: true });
  }
  await batch.commit();
}

const countSnap = await firestore.collection("storeReviews").where("source", "==", "coway.com").get();
console.log(`[apply-official-reviews] 적용 완료. Firestore 내 coway.com 후기 총 건수: ${countSnap.size}건`);
