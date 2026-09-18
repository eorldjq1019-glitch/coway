#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import dotenv from "dotenv";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { maskDoc, reviveDoc, verifyTimestampsInLoadedDocs } from "./mask.mjs";
import { SEED, QA_UID_ENV, assertDumpSelftest } from "./seed.config.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function runSelftest() {
  assertDumpSelftest(maskDoc, reviveDoc);
  console.log("✅ [firestore-dump] --selftest: All assertions passed");
  process.exit(0);
}

async function runDump(args) {
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    console.error("❌ [dump] Refusing: FIRESTORE_EMULATOR_HOST is set in environment (exit 2)");
    process.exit(2);
  }
  const outIdx = args.indexOf("--out");
  const outFile = outIdx >= 0 ? path.resolve(args[outIdx + 1]) : path.resolve(__dirname, "seed/dump.json");
  dotenv.config({ path: path.resolve(__dirname, "../../.env") });
  dotenv.config({ path: path.resolve(__dirname, "../../.env.local") });

  const saRaw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!saRaw) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is required in .env for --dump");
  let sa = typeof saRaw === "string" ? JSON.parse(saRaw) : saRaw;
  if (typeof sa.private_key === "string" && sa.private_key.includes("\\n")) sa.private_key = sa.private_key.replace(/\\n/g, "\n");

  const app = initializeApp({ credential: cert(sa), projectId: "coway-2026" }, "qa-dump");
  const db = getFirestore(app);
  const qaUid = (process.env[QA_UID_ENV] || "").trim();
  const collections = {};

  for (const entry of SEED) {
    const colName = entry.collection, docsMap = new Map();
    if (entry.pick) {
      for (const p of entry.pick) {
        const [field, op, valTpl] = p.where;
        const actualVal = valTpl === "$QA_UID" ? qaUid : valTpl;
        const snap = await db.collection(colName).where(field, op, actualVal).limit(p.limit || 1).get();
        if (snap.empty) console.log(`[dump] ${colName} pick [${field} ${op} ${actualVal}]: 0건`);
        else for (const d of snap.docs) if (!docsMap.has(d.id)) docsMap.set(d.id, d.data());
      }
    } else {
      const snap = await db.collection(colName).limit(entry.limit).get();
      for (const d of snap.docs) docsMap.set(d.id, d.data());
    }
    collections[colName] = [];
    for (const [id, data] of docsMap.entries()) collections[colName].push({ id, data: maskDoc(data) });
    console.log(`[dump] ${colName}: dumped ${collections[colName].length} docs`);
  }

  const meta = { dumpedAt: new Date().toISOString(), qaUid: qaUid ? qaUid.slice(0, 4) + "***" : "[masked]" };
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify({ meta, collections }, null, 2), "utf-8");
  console.log(`✅ [dump] Dump written to ${outFile}`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--selftest")) return runSelftest();
  if (args.includes("--dump")) return runDump(args);
  if (args.includes("--load-and-verify")) return runLoadAndVerify(args);
  if (args.includes("--load-inner")) return runLoadInner(args);
  console.log("Usage: node firestore-dump.mjs [--selftest | --dump --out <file> | --load-and-verify --in <file> --export <dir> | --load-inner --in <file>]");
  process.exit(1);
}

main().catch((err) => { console.error("Fatal error:", err); process.exit(1); });

async function runLoadInner(args) {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!host || (!host.startsWith("127.0.0.1:") && !host.startsWith("localhost:"))) {
    console.error("❌ [load-inner] Refusing: FIRESTORE_EMULATOR_HOST must start with 127.0.0.1: or localhost:", host);
    process.exit(2);
  }
  try {
    const probe = await fetch(`http://${host}/`), probeText = (await probe.text()).trim();
    if (!probe.ok || probeText !== "Ok") {
      console.error("❌ [load-inner] Refusing: probe failed, expected Ok, got:", probeText);
      process.exit(2);
    }
  } catch (pErr) {
    console.error("❌ [load-inner] Probe request failed:", pErr.message);
    process.exit(2);
  }

  const app = initializeApp({ projectId: "coway-2026" }, "qa-load");
  const db = getFirestore(app);
  db.settings({ host, ssl: false });

  const inIdx = args.indexOf("--in");
  const inFile = inIdx >= 0 ? path.resolve(args[inIdx + 1]) : path.resolve(__dirname, "seed/dump.json");
  const dump = JSON.parse(fs.readFileSync(inFile, "utf-8")), { Timestamp } = await import("firebase-admin/firestore");

  const counts = {};
  for (const [colName, docs] of Object.entries(dump.collections)) {
    for (let i = 0; i < docs.length; i += 400) {
      const batch = db.batch();
      for (const item of docs.slice(i, i + 400)) batch.set(db.collection(colName).doc(item.id), reviveDoc(item.data, Timestamp));
      await batch.commit();
    }
    counts[colName] = docs.length;
  }

  dotenv.config({ path: path.resolve(__dirname, "../../.env") });
  dotenv.config({ path: path.resolve(__dirname, "../../.env.local") });
  const qaUid = (process.env[QA_UID_ENV] || process.env.GO_LIVE_CHECK_UID || "").trim();
  if (!qaUid) { console.error("QA UID missing"); process.exit(1); }
  const qaSnap = await db.collection("users").where("openId", "==", qaUid).get();
  let qaDocAction = "유지";
  if (qaSnap.size === 0) {
    const now = new Date();
    await db.collection("users").doc(qaUid).set({
      openId: qaUid, role: "president", name: "QA 점검",
      email: "qa+check@example.invalid", createdAt: now, updatedAt: now, lastSignedIn: now,
    });
    qaDocAction = "생성";
  } else if (qaSnap.size > 1) {
    console.error("❌ [load-inner] QA UID doc count > 1:", qaSnap.size);
    process.exit(1);
  }

  // Note: seed-catalog-from-manifest uses FIRESTORE_EMULATOR_HOST or --allow-prod
  const customerHomeDir = path.resolve(__dirname, "../..");
  const catProc = spawnSync(process.execPath, [
    "scripts/seed-catalog-from-manifest.mjs", "--apply", "--project", "coway-2026"
  ], { cwd: customerHomeDir, env: process.env, stdio: "inherit" });
  if (catProc.status !== 0) {
    console.error("❌ [load-inner] Catalog seeding failed with status:", catProc.status);
    process.exit(1);
  }

  let totalTsPaths = 0;
  for (const [colName, docs] of Object.entries(dump.collections)) {
    const snap = await db.collection(colName).get();
    const expected = colName === "users" && qaDocAction === "생성" ? docs.length + 1 : docs.length;
    if (snap.size !== expected) {
      console.error(`❌ [load-inner] Count mismatch for ${colName}: expected ${expected}, got ${snap.size}`);
      process.exit(1);
    }
    totalTsPaths += await verifyTimestampsInLoadedDocs(db, colName, docs);
  }

  const [prodSnap, planSnap, posSnap] = await Promise.all([
    db.collection("products").get(), db.collection("productRentalPlans").get(), db.collection("productPositions").get()
  ]);
  if (prodSnap.size === 0 || planSnap.size === 0 || posSnap.size === 0) {
    console.error(`❌ [load-inner] Catalog counts must be > 0: products=${prodSnap.size}, productRentalPlans=${planSnap.size}, productPositions=${posSnap.size}`);
    process.exit(1);
  }

  const summary = {
    lane: { emulator: host, status: "Ok" },
    collections: {
      ...counts,
      users: qaDocAction === "생성" ? (counts.users || 0) + 1 : (counts.users || 0),
      products: prodSnap.size, productRentalPlans: planSnap.size, productPositions: posSnap.size,
    },
    tsVerifiedPaths: totalTsPaths, qaUser: { uid: qaUid, action: qaDocAction },
  };
  console.log("\n=== [load-inner] Summary JSON ===");
  console.log(JSON.stringify(summary, null, 2));
}

async function runLoadAndVerify(args) {
  const inIdx = args.indexOf("--in"), expIdx = args.indexOf("--export");
  const inFile = inIdx >= 0 ? path.resolve(args[inIdx + 1]) : path.resolve(__dirname, "seed/dump.json");
  const exportDir = expIdx >= 0 ? path.resolve(args[expIdx + 1]) : path.resolve(__dirname, "seed/export");

  const dumpScriptAbs = fileURLToPath(import.meta.url);
  const firebaseCwd = fs.existsSync("C:/Users/cs376/안티그래비티/코웨이/firebase.json")
    ? "C:/Users/cs376/안티그래비티/코웨이" : path.resolve(__dirname, "../..");

  const dumpScriptNorm = dumpScriptAbs.replace(/\\/g, "/"), inFileNorm = inFile.replace(/\\/g, "/");
  const exportDirNorm = exportDir.replace(/\\/g, "/");
  const innerCmd = `node ${dumpScriptNorm} --load-inner --in ${inFileNorm}`;
  const execArgs = ["emulators:exec", "--only", "firestore", "--project", "coway-2026", "--export-on-exit", exportDirNorm, `"${innerCmd}"`];

  console.log(`[load-and-verify] Spawning firebase emulators:exec in ${firebaseCwd}...`);
  const proc = spawnSync("firebase", execArgs, { cwd: firebaseCwd, stdio: "inherit", shell: process.platform === "win32" });
  if (proc.status !== 0) {
    console.error(`❌ [load-and-verify] firebase emulators:exec exited with code ${proc.status}`);
    process.exit(proc.status || 1);
  }

  const metaFile = path.join(exportDir, "firebase-export-metadata.json");
  if (!fs.existsSync(metaFile)) {
    console.error(`❌ [load-and-verify] Export metadata not found at ${metaFile}`);
    process.exit(1);
  }
  console.log(`✅ [load-and-verify] Verified export metadata at ${metaFile}`);
}
