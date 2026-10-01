import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const sharedDir = path.join(rootDir, "shared");
const snapshotFile = path.join(sharedDir, "staticSnapshot.json");

export async function exportStaticSnapshot(outputPath = snapshotFile) {
  let firestore = null;
  try {
    const { firestore: fsInstance } = await import("../server/_core/firestore.js");
    firestore = fsInstance;
  } catch (err) {
    // offline or without server context
  }

  let faqList = [];
  let businessInfo = null;
  let categoryPriceRanges = [];

  if (firestore) {
    try {
      const faqSnap = await firestore.collection("systemConfigs").doc("faq").get();
      if (faqSnap.exists && Array.isArray(faqSnap.data()?.items)) {
        faqList = faqSnap.data().items;
      }
    } catch {}

    try {
      const bizSnap = await firestore.collection("systemConfigs").doc("businessInfo").get();
      if (bizSnap.exists && bizSnap.data()) {
        businessInfo = bizSnap.data();
      }
    } catch {}

    try {
      const prodSnap = await firestore.collection("products").limit(100).get();
      if (prodSnap && !prodSnap.empty) {
        const catMap = new Map();
        prodSnap.docs.forEach((doc) => {
          const d = doc.data();
          if (!d || d.status === "discontinued") return;
          const cat = d.category || "etc";
          const fee = d.monthlyFee || 0;
          if (fee <= 0) return;
          if (!catMap.has(cat)) {
            const entry = {
              category: cat,
              name: d.categoryName || cat,
              minMonthlyFee: fee,
              maxMonthlyFee: fee,
            };
            if (typeof d.registrationFee === "number") entry.registrationFee = d.registrationFee;
            if (typeof d.installFee === "number") entry.installFee = d.installFee;
            catMap.set(cat, entry);
          } else {
            const cur = catMap.get(cat);
            cur.minMonthlyFee = Math.min(cur.minMonthlyFee, fee);
            cur.maxMonthlyFee = Math.max(cur.maxMonthlyFee, fee);
          }
        });
        if (catMap.size > 0) {
          categoryPriceRanges = Array.from(catMap.values());
        }
      }
    } catch {}
  }

  const snapshotData = {
    updatedAt: new Date().toISOString(),
    organization: businessInfo,
    faq: faqList,
    priceRanges: categoryPriceRanges,
  };

  // 에뮬레이터(QA 레인) 시드 값이 공개 정적 셸에 굽히지 않도록, 에뮬레이터 연결 중에는 저장소 파일 대신 임시 경로에 쓴다(PH13).
  let target = outputPath;
  if (outputPath && process.env.FIRESTORE_EMULATOR_HOST && path.resolve(outputPath) === snapshotFile) {
    target = path.join(os.tmpdir(), "coway-staticSnapshot.emulator.json");
    console.warn(`[export-static-snapshot] 에뮬레이터 연결 중 — 저장소 스냅샷 대신 ${target} 에 씁니다.`);
  }

  if (target) {
    const outDir = path.dirname(target);
    if (!fs.existsSync(outDir)) {
      fs.mkdirSync(outDir, { recursive: true });
    }
    fs.writeFileSync(target, JSON.stringify(snapshotData, null, 2), "utf8");
  }
  return snapshotData;
}

if (process.argv[1] && process.argv[1].endsWith("export-static-snapshot.mjs")) {
  const targetPath = process.argv[2] ? path.resolve(process.argv[2]) : snapshotFile;
  exportStaticSnapshot(targetPath)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("export-static-snapshot error:", err);
      process.exit(1);
    });
}
