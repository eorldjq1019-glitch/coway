import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import { initializeApp, getApps, getApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { scenarios } from "./scenarios.mjs";

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  throw new Error("[FATAL] FIRESTORE_EMULATOR_HOST is not set. Operating Firestore access is strictly forbidden.");
}

const projectId = process.env.GCLOUD_PROJECT || "demo-coway-golden";
if (!projectId.startsWith("demo-")) {
  throw new Error(`[FATAL] Project ID must start with 'demo-'. Got: ${projectId}`);
}

const app = getApps().length ? getApp() : initializeApp({ projectId });
const db = getFirestore(app);

function getFirebaseToolsVersion() {
  try {
    return execSync("firebase --version", { encoding: "utf8", timeout: 5000 }).trim();
  } catch (err) {
    throw new Error(`[FATAL] Failed to read firebase-tools version: ${err?.message || String(err)}`);
  }
}

function normalize(val) {
  if (val === null || val === undefined) return val;
  if (typeof val === "object") {
    if (typeof val.toDate === "function" && typeof val.seconds === "number" && typeof val.nanoseconds === "number") {
      return { _type: "Timestamp", seconds: val.seconds, nanoseconds: val.nanoseconds };
    }
    if (typeof val.path === "string" && typeof val.get === "function") {
      return { _type: "DocumentReference", path: val.path };
    }
    if (typeof val.exists === "boolean" && typeof val.data === "function" && val.ref) {
      return {
        _type: "DocumentSnapshot",
        exists: val.exists,
        id: val.id,
        path: val.ref.path,
        data: val.exists ? normalize(val.data()) : null,
      };
    }
    if (typeof val.size === "number" && Array.isArray(val.docs) && typeof val.empty === "boolean") {
      return {
        _type: "QuerySnapshot",
        size: val.size,
        empty: val.empty,
        docs: val.docs.map((d) => ({
          id: d.id,
          path: d.ref.path,
          data: normalize(d.data()),
        })),
      };
    }
    if (Array.isArray(val)) {
      return val.map(normalize);
    }
    const out = {};
    for (const key of Object.keys(val).sort()) {
      out[key] = normalize(val[key]);
    }
    return out;
  }
  return val;
}

async function clearCollection(colRef) {
  const snap = await colRef.limit(100).get();
  if (snap.empty) return;
  const batch = db.batch();
  for (const doc of snap.docs) {
    batch.delete(doc.ref);
  }
  await batch.commit();
}

async function run() {
  console.log(`[record.mjs] Recording ${scenarios.length} scenarios against emulator at ${process.env.FIRESTORE_EMULATOR_HOST}`);
  const recorded = [];

  for (const s of scenarios) {
    const colName = `golden_${s.name}`;
    const col = db.collection(colName);
    await clearCollection(col);

    if (Array.isArray(s.input?.setup)) {
      const batch = db.batch();
      for (const item of s.input.setup) {
        const { id, ...data } = item;
        batch.set(col.doc(id), data);
      }
      await batch.commit();
    }

    if (typeof s.setup === "function") {
      await s.setup(col, db, s.input);
    }

    let result;
    try {
      const raw = await s.op(col, db, s.input);
      result = normalize(raw);
    } catch (err) {
      result = {
        error: {
          code: err.code ?? (err.name || "Error"),
          messagePrefix: String(err.message || "").slice(0, 80),
        },
      };
    }
    if (result === undefined) {
      result = { success: true };
    }

    recorded.push({
      name: s.name,
      input: s.input,
      result,
    });
    console.log(`  ✓ ${s.name}`);
  }

  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const outputPath = path.join(__dirname, "golden.json");

  let recordedAt = "2026-10-18T00:00:00.000Z";
  if (fs.existsSync(outputPath)) {
    try {
      const existing = JSON.parse(fs.readFileSync(outputPath, "utf8"));
      if (existing.recordedAt) recordedAt = existing.recordedAt;
    } catch {}
  }

  const outputData = {
    recordedAt,
    firebaseToolsVersion: getFirebaseToolsVersion(),
    scenarios: recorded,
  };

  fs.writeFileSync(outputPath, JSON.stringify(outputData, null, 2) + "\n", "utf8");
  console.log(`[record.mjs] Saved ${recorded.length} scenarios to ${outputPath}`);
}

run().catch((err) => {
  console.error("[record.mjs] Fatal error:", err);
  process.exit(1);
});
