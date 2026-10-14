#!/usr/bin/env node
import { register } from "node:module";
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
const isApply = args.includes("--apply");
const allowProd = args.includes("--allow-prod");
const projectIdx = args.indexOf("--project");

if (projectIdx === -1 || !args[projectIdx + 1]) {
  console.error("Error: --project <projectId> is required");
  process.exit(1);
}
const project = args[projectIdx + 1];
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;

const { buildSeedReviews, backupCollection, applySeedDocs } = await import("../server/db/storeSeed.ts");
const reviews = buildSeedReviews();

console.log(`[seed-store-sample-reviews] Mode: ${isApply ? "APPLY" : "DRY-RUN"}, Project: ${project}`);
console.log(`[seed-store-sample-reviews] 대상 문서 목록 (총 ${reviews.length}건):`);
for (const r of reviews) {
  console.log(`  - id: ${r.id} (cat: ${r.productCategory}, rating: ${r.rating}, author: ${r.authorMasked})`);
}

if (!isApply) {
  console.log(`[seed-store-sample-reviews] DRY-RUN 완료: 쓰기 0건. 실제 적용 시 --apply 플래그를 사용하세요.`);
  process.exit(0);
}

const { assertSeedTarget } = await import("../server/db/catalogSeedGuard.ts");
assertSeedTarget({ emulatorHost, allowProd });

const backupDir = path.join(__dirname, ".seed-backup");
const backupPath = await backupCollection("storeReviews", backupDir);
console.log(`[seed-store-sample-reviews] 백업 저장 완료: ${backupPath}`);

const { created, skipped } = await applySeedDocs("storeReviews", reviews);
console.log(`[seed-store-sample-reviews] 적용 결과: 생성 ${created}건, 건너뜀(기존 존재) ${skipped}건`);

const { firestore } = await import("../server/_core/firestore.js");
const afterSnap = await firestore.collection("storeReviews").get();
console.log(`[seed-store-sample-reviews] 적용 후 재조회 건수: ${afterSnap.size}건`);
