import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const TARGET_COLLECTIONS = [
  { collection: "products", field: "name" },
  { collection: "organizationUnits", field: "name" },
  { collection: "catalogTags", field: "label" },
  { collection: "partnerHeroSlides", field: "headline" },
  { collection: "partnerCareerCards", field: "title" },
  { collection: "special_codes", field: "code" },
  { collection: "savedFilters", field: "name" },
];

export function selectTargets(docs, prefix, field = "name") {
  if (!Array.isArray(docs) || typeof prefix !== "string" || !prefix) return [];
  return docs.filter((doc) => {
    if (!doc || typeof doc !== "object") return false;
    const data = doc.data && typeof doc.data === "object" ? doc.data : doc;
    const val = data[field];
    return typeof val === "string" && val.startsWith(prefix);
  });
}

export function resolveMode(flags) {
  if (!flags || typeof flags.prefix !== "string" || !flags.prefix.trim()) {
    throw new Error("Missing required prefix");
  }
  return flags.confirm === true ? "delete" : "list";
}

function parseArgs(args) {
  const flags = { prefix: "", confirm: false, selftest: false };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--selftest") flags.selftest = true;
    else if (arg === "--confirm") flags.confirm = true;
    else if (arg === "--prefix" && i + 1 < args.length) {
      flags.prefix = args[++i];
    } else if (arg.startsWith("--prefix=")) {
      flags.prefix = arg.slice("--prefix=".length);
    }
  }
  return flags;
}

function runSelfTest() {
  const dummyDocs = [
    { id: "d1", data: { name: "QA_20260919_01" } },
    { id: "d2", data: { name: "PROD_PROD" } },
    { id: "d3", data: {} },
    { id: "d4", data: { title: "QA_20260919_02" } },
  ];
  const targets = selectTargets(dummyDocs, "QA_");
  if (targets.length !== 1 || targets[0].id !== "d1") {
    throw new Error("SelfTest failed: selectTargets default field mismatch");
  }
  const titleTargets = selectTargets(dummyDocs, "QA_", "title");
  if (titleTargets.length !== 1 || titleTargets[0].id !== "d4") {
    throw new Error("SelfTest failed: selectTargets custom field mismatch");
  }
  if (resolveMode({ prefix: "QA_1" }) !== "list") {
    throw new Error("SelfTest failed: resolveMode list mismatch");
  }
  if (resolveMode({ prefix: "QA_1", confirm: true }) !== "delete") {
    throw new Error("SelfTest failed: resolveMode delete mismatch");
  }
  let threw = false;
  try { resolveMode({}); } catch { threw = true; }
  if (!threw) throw new Error("SelfTest failed: resolveMode empty prefix should throw");
  console.log("✅ [prod-cleanup] --selftest passed successfully.");
}

export async function main() {
  const flags = parseArgs(process.argv.slice(2));
  if (flags.selftest) {
    runSelfTest();
    process.exit(0);
  }

  if (!flags.prefix || !flags.prefix.startsWith("QA_")) {
    console.error("❌ Error: --prefix is required and must start with 'QA_' (e.g. --prefix QA_20260919)");
    process.exit(2);
  }

  const mode = resolveMode(flags);
  console.log(`[prod-cleanup] Mode: ${mode.toUpperCase()}, Prefix: "${flags.prefix}"`);

  const { initializeApp, cert, getApps } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");

  const envPath = path.resolve(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    const dotenv = await import("dotenv");
    dotenv.config({ path: envPath });
  }

  let sa = null;
  const rawKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY || process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (rawKey) {
    try {
      sa = JSON.parse(rawKey.startsWith("{") ? rawKey : Buffer.from(rawKey, "base64").toString("utf8"));
    } catch {
      console.warn("[prod-cleanup] Failed to parse service account credentials");
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || sa?.project_id || "coway-2026";
  const existingApp = getApps().find((a) => a.name === "qa-cleanup");
  const app = existingApp || (sa?.client_email && sa?.private_key
    ? initializeApp({ credential: cert(sa) }, "qa-cleanup")
    : initializeApp({ projectId }, "qa-cleanup"));

  const db = getFirestore(app);
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    console.log(`[prod-cleanup] Using Firestore emulator host: ${process.env.FIRESTORE_EMULATOR_HOST}`);
  }

  let totalDeleted = 0;
  let totalFound = 0;

  for (const { collection, field } of TARGET_COLLECTIONS) {
    try {
      const snap = collection === "savedFilters"
        ? await db.collectionGroup("savedFilters").get()
        : await db.collection(collection).get();
      const docs = snap.docs.map((d) => ({ id: d.id, data: d.data(), ref: d.ref }));
      const targets = selectTargets(docs, flags.prefix, field);
      totalFound += targets.length;

      if (mode === "list") {
        console.log(`[LIST] ${collection} (${targets.length} match):`);
        for (const t of targets) {
          console.log(`  - id: ${t.id}, ${field}: "${t.data[field]}"`);
        }
      } else {
        for (const t of targets) {
          const fresh = await t.ref.get();
          if (!fresh.exists) {
            console.warn(`[WARN] Skipping ${collection}/${t.id}: Document no longer exists`);
            continue;
          }
          const freshVal = fresh.data()?.[field];
          if (typeof freshVal !== "string" || !freshVal.startsWith(flags.prefix)) {
            console.warn(`[WARN] Skipping ${collection}/${t.id}: Re-check failed for field "${field}"`);
            continue;
          }
          await t.ref.delete();
          totalDeleted++;
          console.log(`[DELETED] ${collection}/${t.id} (${field}="${freshVal}")`);
        }
      }
    } catch (err) {
      console.warn(`[WARN] Error querying ${collection}:`, err.message);
    }
  }

  if (mode === "list") {
    console.log(`[prod-cleanup] List completed. Found ${totalFound} targets. Deletions: 0.`);
  } else {
    console.log(`[prod-cleanup] Delete completed. Total deleted: ${totalDeleted} documents.`);
  }
}

const isDirectEntry = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isDirectEntry) {
  main().catch((err) => {
    console.error("[prod-cleanup] Fatal error:", err);
    process.exit(1);
  });
}
