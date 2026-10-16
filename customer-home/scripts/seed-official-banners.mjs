#!/usr/bin/env node
/**
 * customer-home/scripts/seed-official-banners.mjs
 * 공식 배너(storeBanners) Firestore 등록 스크립트
 * source: "official-coway" 인 문서만 대상 (사장님이 등록한 일반 배너는 절대 건드리지 않음)
 * 기본: dry-run 미리보기, --apply --allow-prod 시 백업 후 upsert 실행
 */

import { register } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { toStoreBannerDoc } from "./officialBanners.mjs";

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
  --input <file>     R2 업로드 완료된 JSON (official_banners.uploaded.json) 경로 (필수)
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

let bannerData;
try {
  bannerData = JSON.parse(fs.readFileSync(inputPath, "utf-8"));
} catch (e) {
  console.error(`Error: JSON 파싱 실패: ${e.message}`);
  process.exit(1);
}

const banners = bannerData.banners || [];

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

// 2. 반영 대상 계산
const now = new Date();
const preparedDocs = [];
let newCount = 0;
let updateCount = 0;
let unchangedCount = 0;

for (const b of banners) {
  const docId = `official-${b.rawNumber || b.order || 0}-${b.kind}`;
  const bannerDoc = toStoreBannerDoc({ ...b, id: docId }, b.ourProductId, now);
  const fullDoc = {
    ...bannerDoc,
    source: "official-coway",
    updatedAt: now,
  };

  if (existingDocsMap.has(docId)) {
    const existing = existingDocsMap.get(docId);
    // source check: 절대 사장님 배너 덮어쓰기 금지
    if (existing.source !== "official-coway") {
      console.warn(`[seed-official-banners] Skip ID collision with non-official banner: ${docId}`);
      continue;
    }
    // 간단 변경 여부 확인
    if (
      existing.title === fullDoc.title &&
      existing.linkUrl === fullDoc.linkUrl &&
      existing.imageUrl === fullDoc.imageUrl &&
      existing.mobileImageUrl === fullDoc.mobileImageUrl
    ) {
      unchangedCount++;
    } else {
      updateCount++;
    }
    preparedDocs.push({ id: docId, data: fullDoc, isNew: false });
  } else {
    newCount++;
    preparedDocs.push({
      id: docId,
      data: {
        ...fullDoc,
        createdAt: now,
      },
      isNew: true,
    });
  }
}

console.log(`[seed-official-banners] Mode: ${isApply ? "APPLY" : "DRY-RUN"}, Project: ${project}`);
console.log(`[seed-official-banners] 기존 전체 배너: ${snap.size}개 (사장님 등록: ${ownerBannerCount}개, 공식 배너: ${officialBannerCount}개)`);
console.log(`[seed-official-banners] 공식 배너 반영 계획: 신규=${newCount}, 변경=${updateCount}, 유지=${unchangedCount}`);

if (!isApply) {
  console.log(`[seed-official-banners] DRY-RUN 완료: 쓰기 0건. 실제 적용 시 --apply --allow-prod 플래그를 사용하세요.`);
  process.exit(0);
}

// 3. 실제 적용 가드
assertSeedTarget({ emulatorHost, allowProd });

// 4. 백업 수행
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

// 5. Batch Upsert 실행 (500개씩 청크)
const batchLimit = 400;
let committedCount = 0;

for (let i = 0; i < preparedDocs.length; i += batchLimit) {
  const chunk = preparedDocs.slice(i, i + batchLimit);
  const batch = firestore.batch();
  for (const item of chunk) {
    const ref = firestore.collection("storeBanners").doc(item.id);
    batch.set(ref, item.data, { merge: true });
  }
  await batch.commit();
  committedCount += chunk.length;
}

console.log(`[seed-official-banners] DB 반영 완료: ${committedCount}건 upsert.`);

// 6. 재조회 및 검증
const reSnap = await firestore.collection("storeBanners").get();
let postOfficialCount = 0;
for (const doc of reSnap.docs) {
  if (doc.data()?.source === "official-coway") {
    postOfficialCount++;
  }
}
console.log(`[seed-official-banners] 재조회 검증: 공식 배너 총 ${postOfficialCount}건 저장됨.`);
console.log(`[seed-official-banners] 안내: 공개 배너 캐시는 최대 5분 뒤 자동 반영됩니다.`);
