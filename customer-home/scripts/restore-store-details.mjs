#!/usr/bin/env node
import { register } from "node:module";
import path from "node:path";
import fs from "node:fs";

const loaderCode = `export async function resolve(s, c, n) { try { return await n(s, c); } catch (e) { if (s.endsWith(".js")) { try { return await n(s.slice(0, -3) + ".ts", c); } catch {} } throw e; } }`;
register(`data:text/javascript;base64,${Buffer.from(loaderCode).toString("base64")}`, import.meta.url);

export async function restoreStoreDetails(options, deps = {}) {
  const { backupPath, only, isApply = false, allowProd = false, project = "coway-2026" } = options;
  if (!backupPath || !fs.existsSync(backupPath)) {
    throw new Error(`[오류] --backup 파일이 유효하지 않습니다: ${backupPath}`);
  }

  const backups = JSON.parse(fs.readFileSync(backupPath, "utf8"));
  if (!Array.isArray(backups)) throw new Error("[오류] 백업 데이터는 배열 형식이어야 합니다.");

  let targets = backups;
  if (only) {
    const onlySet = new Set(only.split(",").map(s => s.trim()).filter(Boolean));
    targets = targets.filter(t => t && onlySet.has(t.id));
  }

  let totalFields = 0;
  const plans = [];
  for (const b of targets) {
    if (!b?.id) continue;
    const fields = {};
    let count = 0;
    if ("detailImages" in b) { fields.detailImages = b.detailImages; count++; }
    else { fields.detailImages = "__DELETE__"; count++; }

    if ("detailImagesMobile" in b) { fields.detailImagesMobile = b.detailImagesMobile; count++; }
    else { fields.detailImagesMobile = "__DELETE__"; count++; }

    if ("detailSource" in b) { fields.detailSource = b.detailSource; count++; }
    else { fields.detailSource = "__DELETE__"; count++; }

    totalFields += count;
    plans.push({ id: b.id, fields, count });
  }

  if (!isApply) {
    console.log(`[DRY-RUN] 복원 예정 상품: ${plans.length}개, 변경 예정 필드: ${totalFields}개`);
    return { isApply: false, targetCount: plans.length, totalFields, plans };
  }

  if (deps.assertSeedTarget) {
    deps.assertSeedTarget({ emulatorHost: process.env.FIRESTORE_EMULATOR_HOST, allowProd });
  } else {
    const { assertSeedTarget } = await import("../server/db/catalogSeedGuard.ts");
    assertSeedTarget({ emulatorHost: process.env.FIRESTORE_EMULATOR_HOST, allowProd });
  }

  let firestore = deps.firestore;
  if (!firestore) {
    process.env.VITE_FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID = project;
    firestore = (await import("../server/_core/firestore.js")).firestore;
  }

  const deleteVal = deps.deleteField ? deps.deleteField() : ((await import("firebase-admin/firestore")).FieldValue.delete());

  let restoredCount = 0;
  for (const p of plans) {
    const payload = {};
    for (const [k, v] of Object.entries(p.fields)) {
      payload[k] = v === "__DELETE__" ? deleteVal : v;
    }
    await firestore.collection("products").doc(p.id).update(payload);
    restoredCount++;
  }

  let verifiedCount = 0;
  for (const p of plans) {
    const snap = await firestore.collection("products").doc(p.id).get();
    if (snap.exists) verifiedCount++;
  }
  console.log(`[복원 완료] 대상: ${plans.length}개 중 ${restoredCount}개 반영, 재조회 확인: ${verifiedCount}개`);
  return { isApply: true, targetCount: plans.length, restoredCount, verifiedCount, plans };
}

// CLI 실행 처리
const isCli = process.argv[1] && (process.argv[1].endsWith("restore-store-details.mjs") || process.argv[1].endsWith("restore-store-details"));
if (isCli) {
  const args = process.argv.slice(2);
  const getArg = (f, def = undefined) => { const i = args.indexOf(f); return i >= 0 && args[i + 1] ? args[i + 1] : def; };
  if (args.includes("--help") || args.includes("-h")) {
    console.log("사용법: node scripts/restore-store-details.mjs --backup <백업 json> [--only id,id] [--apply --allow-prod]");
    process.exit(0);
  }
  const backupPath = getArg("--backup");
  if (!backupPath) {
    console.error("[오류] --backup <백업 JSON 경로> 인자가 필요합니다.");
    process.exit(1);
  }
  const only = getArg("--only");
  const isApply = args.includes("--apply");
  const allowProd = args.includes("--allow-prod");
  const project = getArg("--project", "coway-2026");

  try {
    await restoreStoreDetails({ backupPath, only, isApply, allowProd, project });
  } catch (err) {
    console.error(err.message || String(err));
    process.exit(1);
  }
}
