import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";
import { register } from "node:module";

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
try {
  register(`data:text/javascript;base64,${Buffer.from(loaderCode).toString("base64")}`, import.meta.url);
} catch {}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const sharedDir = path.join(rootDir, "shared");
const snapshotFile = path.join(sharedDir, "staticSnapshot.json");

export async function exportStaticSnapshot(outputPath = snapshotFile) {
  let firestore = null;
  try {
    const mod = await import("../server/_core/firestore.js");
    firestore = mod.firestore;
    if (!firestore) throw new Error("Firestore instance missing");
  } catch (err) {
    console.error("[export-static-snapshot] Firestore import 실패:", err);
    process.exit(1);
    throw err;
  }

  let businessInfo = null;
  try {
    const bizSnap = await firestore.collection("systemConfigurations").doc("business_info").get();
    if (bizSnap.exists) {
      const d = bizSnap.data();
      let v = d?.valueJson;
      if (typeof v === "string") {
        try { v = JSON.parse(v); } catch {}
      }
      if (v && typeof v === "object") {
        businessInfo = v;
      }
    }
  } catch (err) {
    console.error("[export-static-snapshot] Firestore business_info 읽기 실패:", err);
    process.exit(1);
    throw err;
  }

  const snapshotData = {
    updatedAt: new Date().toISOString(),
    organization: businessInfo,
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
