#!/usr/bin/env node
/**
 * customer-home/scripts/seed-official-banners.mjs
 * 공식 배너(storeBanners) Firestore 등록 스크립트
 * source: "official-coway" 인 문서만 대상 (사장님이 등록한 일반 배너는 절대 건드리지 않음)
 * 기본: dry-run 미리보기, --apply --allow-prod 시 백업 후 upsert 및 삭제 실행
 */

import { register } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { planOfficialBanners } from "./seedOfficialBannerPlan.mjs";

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
  console.log(`사용법: node scripts/seed-official-banners.mjs --input <json> --project <id> [options]

옵션:
  --input <file>        R2 업로드 완료된 JSON (official_banners.uploaded.json) 경로 (필수)
  --project <id>        Firestore 프로젝트 ID (필수)
  --apply               실제 DB 반영 (기본값: dry-run 미리보기)
  --allow-prod          운영 환경 반영 허용 플래그
  --allow-mass-delete   50% 초과 대량 삭제 허용 플래그
  --help, -h            도움말 출력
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
const allowMassDelete = args.includes("--allow-mass-delete");
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;

if (!fs.existsSync(inputPath)) {
  console.error(`Error: 입력 파일이 존재하지 않습니다: ${inputPath}`);
  process.exit(1);
}

let bannerData;
try {
  bannerData = JSON.parse(fs.readFileSync(inputPath, "utf-8"));
} catch (e) {
  console.error(`Error: JSON 파싱 실패: ${e.message}`);
  process.exit(1);
}

const rawBanners = Array.isArray(bannerData) ? bannerData : bannerData?.banners;
if (!Array.isArray(rawBanners) || rawBanners.length === 0 || !rawBanners.some((b) => b?.kind === "hero" || b?.kind === "recommend")) {
  console.error("입력이 비어 있음 — 기존 공식 배너를 지우지 않습니다");
  process.exit(1);
}
const banners = rawBanners;

const { firestore } = await import("../server/_core/firestore.js");
const { assertSeedTarget } = await import("../server/db/catalogSeedGuard.ts");

// 1. 기존 storeBanners 컬렉션 조회
const snap = await firestore.collection("storeBanners").get();
const existingDocsMap = new Map();
let ownerBannerCount = 0;
let officialBannerCount = 0;

for (const doc of snap.docs) {
  const data = doc.data() || {};
  existingDocsMap.set(doc.id, data);
  if (data.source === "official-coway") {
    officialBannerCount++;
  } else {
    ownerBannerCount++;
  }
}

// 2. 반영 계획 수립
const now = new Date();
let planResult;
try {
  planResult = planOfficialBanners(banners, existingDocsMap, { now, allowMassDelete });
} catch (err) {
  console.error(`[seed-official-banners] Error: ${err.message}`);
  process.exit(1);
}
const { upserts, deletes, skippedForeign, stats } = planResult;

for (const skippedId of skippedForeign) {
  console.warn(`[seed-official-banners] Skip ID collision with non-official banner: ${skippedId}`);
}

console.log(`[seed-official-banners] Mode: ${isApply ? "APPLY" : "DRY-RUN"}, Project: ${project}`);
console.log(`[seed-official-banners] 기존 전체 배너: ${snap.size}개 (사장님 등록: ${ownerBannerCount}개, 공식 배너: ${officialBannerCount}개)`);
console.log(`[seed-official-banners] 공식 배너 반영 계획: 신규=${stats.newCount}, 변경=${stats.updateCount}, 유지=${stats.unchangedCount}, 삭제 예정(예전 번호)=${deletes.length}`);

if (!isApply) {
  console.log(`[seed-official-banners] DRY-RUN 완료: 쓰기 0건. 실제 적용 시 --apply --allow-prod 플래그를 사용하세요.`);
  process.exit(0);
}

// 3. 실제 적용 가드
assertSeedTarget({ emulatorHost, allowProd });

// 4. 백업 수행 (삭제 대상 포함 기존 공식 배너 전체 백업)
const backupDir = path.join(__dirname, ".seed-backup");
if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true });
}

const backupData = [];
for (const [id, data] of existingDocsMap.entries()) {
  if (data.source === "official-coway") {
    backupData.push({ id, ...data });
  }
}

const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupFile = path.join(backupDir, `storeBanners-official-${timestamp}.json`);
fs.writeFileSync(backupFile, JSON.stringify(backupData, null, 2), "utf-8");
console.log(`[seed-official-banners] 기존 공식 배너 백업 완료: ${backupFile} (${backupData.length}건)`);

// 5. Batch Upsert & Delete 실행 (400개씩 청크)
const batchLimit = 400;
let committedUpserts = 0;
let committedDeletes = 0;
const ops = [
  ...upserts.map((u) => ({ type: "set", id: u.id, data: u.data })),
  ...deletes.map((id) => ({ type: "delete", id })),
];

for (let i = 0; i < ops.length; i += batchLimit) {
  const chunk = ops.slice(i, i + batchLimit);
  const batch = firestore.batch();
  for (const op of chunk) {
    const ref = firestore.collection("storeBanners").doc(op.id);
    if (op.type === "set") {
      batch.set(ref, op.data, { merge: true });
      committedUpserts++;
    } else {
      batch.delete(ref);
      committedDeletes++;
    }
  }
  await batch.commit();
}

console.log(`[seed-official-banners] DB 반영 완료: ${committedUpserts}건 upsert, ${committedDeletes}건 delete.`);

// 6. 재조회 및 검증
const reSnap = await firestore.collection("storeBanners").get();
let postOfficialCount = 0;
for (const doc of reSnap.docs) {
  if (doc.data()?.source === "official-coway") {
    postOfficialCount++;
  }
}
console.log(`[seed-official-banners] 재조회 검증: 공식 배너 총 ${postOfficialCount}건 저장됨.`);

if (postOfficialCount !== upserts.length) {
  console.error(`[seed-official-banners] 검증 실패: 계획 ${upserts.length}건, 저장 ${postOfficialCount}건`);
  process.exit(1);
}

console.log(`[seed-official-banners] 안내: 공개 배너 캐시는 최대 5분 뒤 자동 반영됩니다.`);
