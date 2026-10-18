#!/usr/bin/env node
import { register } from "node:module";
import path from "node:path";
import fs from "node:fs";
import { S3Client, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";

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

const { filterDetailImages, splitDetailImages } = await import("./detailImageFilter.mjs");
const { planProduct, processImage, applyProduct, validateR2Config } = await import("../server/db/storeDetailsApply.ts");

const args = process.argv.slice(2);
function getArg(flag, def = undefined) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : def;
}

if (args.includes("--help") || args.includes("-h")) {
  console.log("사용법: node scripts/apply-store-details.mjs [--input <경로>] [--offline] [--out <경로>] [--apply] [--allow-prod] [--only <id,...>]");
  process.exit(0);
}

const inputPath = getArg("--input"), project = getArg("--project", "coway-2026");
const isApply = args.includes("--apply"), allowProd = args.includes("--allow-prod"), isOffline = args.includes("--offline");
const outPath = getArg("--out"), onlyArg = getArg("--only");
const concurrency = Math.max(1, parseInt(getArg("--concurrency", "4"), 10) || 4);
if (!inputPath || !fs.existsSync(inputPath)) {

  console.error(`[오류] 입력 파일이 존재하지 않습니다: ${inputPath}`);
  process.exit(1);
}

let r2Config = null, s3 = null, r2Head = null, r2Put = null;
if (!isOffline) {
  try {
    r2Config = validateR2Config(process.env);
    s3 = new S3Client({
      region: "auto",
      endpoint: `https://${r2Config.accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: r2Config.accessKeyId, secretAccessKey: r2Config.secretAccessKey },
    });
    r2Head = async (key) => {
      try { await s3.send(new HeadObjectCommand({ Bucket: r2Config.bucket, Key: key })); return true; } catch { return false; }
    };
    r2Put = (key, buffer, contentType) =>
      s3.send(new PutObjectCommand({ Bucket: r2Config.bucket, Key: key, Body: buffer, ContentType: contentType }));
  } catch (err) {
    console.error(`[오류] R2 설정 검증 실패: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}

if (isApply) {
  const { assertSeedTarget } = await import("../server/db/catalogSeedGuard.ts");
  assertSeedTarget({ emulatorHost: process.env.FIRESTORE_EMULATOR_HOST, allowProd });
}

const rawData = JSON.parse(fs.readFileSync(inputPath, "utf8"));
const matched = rawData.matched || {};
let targetIds = Object.keys(matched);
if (onlyArg) {
  const onlySet = new Set(onlyArg.split(",").map(s => s.trim()).filter(Boolean));
  targetIds = targetIds.filter(id => onlySet.has(id));
}

const dryrunProducts = [];
let totalPcBefore30 = 0, totalPc = 0, totalMobile = 0, totalRemoved = 0, over30Count = 0;
const globalReasons = {};

for (const id of targetIds) {
  const rawImages = Array.isArray(matched[id]?.detailImages) ? matched[id].detailImages : [];
  if (rawImages.length > 30) over30Count++;
  const pcBefore30 = Math.min(rawImages.length, 30);
  totalPcBefore30 += pcBefore30;

  const split = splitDetailImages(rawImages);
  matched[id].detailImages = split.pc;
  matched[id].detailImagesMobile = split.mobile;

  const productReasons = {};
  for (const r of split.removed) {
    productReasons[r.reason] = (productReasons[r.reason] || 0) + 1;
    globalReasons[r.reason] = (globalReasons[r.reason] || 0) + 1;
  }
  totalPc += split.pc.length; totalMobile += split.mobile.length; totalRemoved += split.removed.length;
  dryrunProducts.push({ id, pcBefore30, pc: split.pc.length, mobile: split.mobile.length, removed: productReasons });
}

const plans = targetIds.map(id => planProduct(id, matched[id], { collectedAt: rawData.collectedAt }));

// DRY-RUN 모드
if (!isApply) {
  const outputData = {
    products: dryrunProducts,
    totals: {
      productsCount: dryrunProducts.length, over30Count, totalPcBefore30,
      totalPc, totalMobile, totalRemoved, removedByReason: globalReasons,
    },
  };
  if (outPath) {
    const fullOut = path.resolve(process.cwd(), outPath);
    fs.mkdirSync(path.dirname(fullOut), { recursive: true });
    fs.writeFileSync(fullOut, JSON.stringify(outputData, null, 2), "utf8");
    console.log(`[DRY-RUN] 결과 JSON 저장: ${fullOut}`);
  }
  console.log(`[DRY-RUN] 대상: ${plans.length}개, 오프라인: ${isOffline}`);
  console.log(`- 30장 초과 제품: ${over30Count}개\n- 기존 30장 상한 PC: ${totalPcBefore30}장\n- 분리 후 PC: ${totalPc}장\n- 분리 후 모바일: ${totalMobile}장\n- 제외된 잡이미지: ${totalRemoved}장\n- 사유별 제외: ${JSON.stringify(globalReasons)}`);

  if (!isOffline && r2Head) {
    let totalImages = 0, alreadyInR2 = 0;
    for (const p of plans) {
      totalImages += p.images.length;
      for (const img of p.images) { if (await r2Head(img.key)) alreadyInR2++; }
    }
    const toUpload = totalImages - alreadyInR2;
    const estMb = ((toUpload * 120 * 1024) / (1024 * 1024)).toFixed(2);
    console.log(`- 총 상세 이미지: ${totalImages}장, R2 기등록: ${alreadyInR2}장, 신규 업로드 예정: ${toUpload}장 (~${estMb} MB)`);
  }
  console.log(`[DRY-RUN] 쓰기 0건 완료.`);
  process.exit(0);
}

// APPLY 모드
process.env.VITE_FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID = project;
const { firestore } = await import("../server/_core/firestore.js");
const backupDir = path.resolve(process.cwd(), "scripts/.seed-backup");
fs.mkdirSync(backupDir, { recursive: true });
const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupPath = path.join(backupDir, `products-details-${timestamp}.json`);
const progressPath = path.join(backupDir, "apply-store-details.progress.json");

const backups = [];

for (const id of targetIds) {
  const snap = await firestore.collection("products").doc(id).get();
  if (snap.exists) backups.push({ id, ...snap.data() });
}
fs.writeFileSync(backupPath, JSON.stringify(backups, null, 2), "utf8");
console.log(`[APPLY] 기존 ${backups.length}개 제품 백업 완료: ${backupPath}`);

let progress = { completed: [] };
if (fs.existsSync(progressPath)) {
  try { progress = JSON.parse(fs.readFileSync(progressPath, "utf8")); } catch {}
}
const completedSet = new Set(progress.completed || []), failedImages = [], allUploadedKeys = [];

for (const plan of plans) {
  if (completedSet.has(plan.productId)) continue;
  console.log(`[처리 중] ${plan.productId} (이미지 ${plan.images.length}장)...`);
  const results = [];
  const queue = [...plan.images];
  const workers = Array.from({ length: concurrency }, async () => {
    while (queue.length > 0) {
      const item = queue.shift();
      if (!item) break;
      const res = await processImage(item, {
        head: r2Head,
        fetch: async (url) => { await new Promise(r => setTimeout(r, 200)); return fetch(url); },
        put: r2Put, publicUrl: r2Config.publicUrl,
      });
      results.push(res);
      if (res.ok && res.key) allUploadedKeys.push(res.key);
      else if (!res.ok) failedImages.push({ productId: plan.productId, sourceUrl: item.sourceUrl, reason: res.reason });
    }
  });
  await Promise.all(workers);
  await applyProduct(plan, results, {
    updateProduct: (id, data) => firestore.collection("products").doc(id).update(data),
  });
  progress.completed.push(plan.productId);
  fs.writeFileSync(progressPath, JSON.stringify(progress, null, 2), "utf8");
}

let filledCount = 0;
for (const id of targetIds) {
  const snap = await firestore.collection("products").doc(id).get();
  const d = snap.data();
  if (Array.isArray(d?.detailImages) && d.detailImages.length > 0) filledCount++;
}
console.log(`\n=== 재조회 검증 결과 ===\n- detailImages 채워진 제품: ${filledCount}/${targetIds.length}`);

const samples = allUploadedKeys.slice(0, 5);
let samplePassed = 0;
for (const key of samples) { if (await r2Head(key)) samplePassed++; }
console.log(`- R2 표본 검증: ${samplePassed}/${samples.length} 존재 확인`);
if (failedImages.length > 0) console.log(`- 실패 이미지 목록 (${failedImages.length}건):`, failedImages);

