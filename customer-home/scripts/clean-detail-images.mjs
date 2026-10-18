#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { filterDetailImages } from "./detailImageFilter.mjs";

const args = process.argv.slice(2);

function getArg(flag, def = undefined) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : def;
}

const isDryRun = args.includes("--dry-run");
const isApply = args.includes("--apply");
const sourcePath = getArg("--source", "c:/tmp/coway-scrape/result.json");
const outPath = getArg("--out");
const backupPath = getArg("--backup");
const project = getArg("--project", "coway-2026");

if (!isDryRun && !isApply) {
  console.log("사용법: node scripts/clean-detail-images.mjs [--dry-run | --apply] [옵션]");
  console.log("  --dry-run             미리보기 모드 (result.json 기준)");
  console.log("  --source <파일>       스크래핑 결과 JSON 경로");
  console.log("  --out <파일>          dry-run 결과 출력 JSON 경로");
  console.log("  --apply               운영 Firestore 적용 모드");
  console.log("  --backup <파일>       apply 모드 시 필수 백업 경로");
  console.log("  --project <id>        Firestore 프로젝트 ID (기본: coway-2026)");
  process.exit(0);
}

if (isApply && !backupPath) {
  console.error("[오류] --apply 모드는 --backup <경로> 지정이 필수입니다. (실행 거부)");
  process.exit(1);
}

if (isDryRun) {
  if (!fs.existsSync(sourcePath)) {
    console.error(`[오류] 소스 파일이 없습니다: ${sourcePath}`);
    process.exit(1);
  }
  const raw = JSON.parse(fs.readFileSync(sourcePath, "utf8"));
  const matched = raw.matched || {};
  const products = {};
  const totals = { before: 0, after: 0, removed: 0 };
  const byReason = {};
  const warnings = [];

  for (const [id, prod] of Object.entries(matched)) {
    const original = Array.isArray(prod?.detailImages) ? prod.detailImages : [];
    const beforeCount = original.length;
    const { kept, removed } = filterDetailImages(original);
    const afterCount = kept.length;
    const removedCount = removed.length;

    const removedByReason = {};
    for (const r of removed) {
      removedByReason[r.reason] = (removedByReason[r.reason] || 0) + 1;
      byReason[r.reason] = (byReason[r.reason] || 0) + 1;
    }

    if (beforeCount > 0 && afterCount === 0) {
      warnings.push({ productId: id, message: "0장 남음 (원래 목록 유지됨)" });
    }

    products[id] = {
      before: beforeCount,
      after: afterCount,
      removed: removedByReason,
    };

    totals.before += beforeCount;
    totals.after += afterCount;
    totals.removed += removedCount;
  }

  const result = { products, totals, byReason, warnings };
  if (outPath) {
    fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(result, null, 2), "utf8");
    console.log(`[DRY-RUN] 결과 저장 완료: ${outPath}`);
  }
  console.log(`[DRY-RUN] 요약: before=${totals.before}, after=${totals.after}, removed=${totals.removed}`);
  console.log(`[DRY-RUN] 사유별:`, byReason);
  if (warnings.length > 0) console.warn(`[DRY-RUN] 경고(${warnings.length}건):`, warnings);
  process.exit(0);
}

if (isApply) {
  process.env.VITE_FIREBASE_PROJECT_ID = project;
  process.env.FIREBASE_PROJECT_ID = project;
  const { firestore } = await import("../server/_core/firestore.js");

  console.log(`[APPLY] Firestore 컬렉션 조회 중... (프로젝트: ${project})`);
  const snap = await firestore.collection("products").get();
  const backupList = [];
  const updateList = [];

  for (const doc of snap.docs) {
    const data = doc.data() || {};
    backupList.push({ id: doc.id, ...data });
    const currentImgs = Array.isArray(data.detailImages) ? data.detailImages : [];
    const { kept } = filterDetailImages(currentImgs);
    if (kept.length !== currentImgs.length) {
      updateList.push({ id: doc.id, before: currentImgs.length, after: kept.length, kept });
    }
  }

  fs.mkdirSync(path.dirname(path.resolve(backupPath)), { recursive: true });
  fs.writeFileSync(backupPath, JSON.stringify(backupList, null, 2), "utf8");
  console.log(`[APPLY] 백업 저장 완료 (${backupList.length}건): ${backupPath}`);

  let updatedCount = 0;
  for (const item of updateList) {
    await firestore.collection("products").doc(item.id).update({
      detailImages: item.kept,
    });
    updatedCount++;
  }
  console.log(`[APPLY] 문서별 update 완료: ${updatedCount}건`);

  const verifySnap = await firestore.collection("products").get();
  let verifiedCount = 0;
  for (const doc of verifySnap.docs) {
    const imgs = doc.data()?.detailImages;
    if (Array.isArray(imgs)) verifiedCount++;
  }
  console.log(`[APPLY] 재조회 검증: ${verifiedCount}/${verifySnap.docs.length} 문서 확인됨`);
}
