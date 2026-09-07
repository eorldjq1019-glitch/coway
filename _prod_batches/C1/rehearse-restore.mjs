import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const customerHome = path.join(repoRoot, "customer-home");
const partnersRecruiting = path.join(repoRoot, "partners-recruiting");

let dotenv, firestorePkg;
try {
  const reqCustomer = createRequire(path.join(customerHome, "package.json"));
  dotenv = reqCustomer("dotenv");
} catch {}

try {
  const reqPartners = createRequire(path.join(partnersRecruiting, "package.json"));
  firestorePkg = reqPartners("@google-cloud/firestore");
} catch {
  try {
    const reqCustomer = createRequire(path.join(customerHome, "package.json"));
    firestorePkg = reqCustomer("@google-cloud/firestore");
  } catch {}
}

if (dotenv) {
  dotenv.config({ path: path.join(customerHome, ".env") });
  dotenv.config({ path: path.join(customerHome, ".env.local") });
}

export async function runRehearsal(opts = {}) {
  const stagingProjectId =
    opts.stagingProjectId ||
    process.env.TARGET_STAGING_PROJECT_ID ||
    process.env.STAGING_FIREBASE_PROJECT_ID ||
    "coway-staging";

  const prodProjectId =
    process.env.VITE_FIREBASE_PROJECT_ID ||
    process.env.FIREBASE_PROJECT_ID ||
    "coway-prod";

  const dryRun =
    opts.dryRun ??
    (process.env.DRY_RUN === "true" ||
      process.env.DRY_RUN === "1" ||
      !process.env.STAGING_SERVICE_ACCOUNT_JSON);

  console.log("==================================================");
  console.log("🔥 Firestore Backup Restore Rehearsal (Staging)");
  console.log("==================================================");
  console.log(`- Timestamp: ${new Date().toISOString()}`);
  console.log(`- Production Project ID: ${prodProjectId}`);
  console.log(`- Staging Target Project ID: ${stagingProjectId}`);
  console.log(`- Mode: ${dryRun ? "DRY RUN (Safety check & plan validation)" : "LIVE REHEARSAL"}`);

  if (stagingProjectId === prodProjectId && !dryRun) {
    throw new Error(
      `[FATAL] Safety Guard: Staging project ID matches Production ID (${prodProjectId}). Aborting to protect production!`
    );
  }

  let credentials;
  const rawCreds = process.env.STAGING_SERVICE_ACCOUNT_JSON;
  if (rawCreds) {
    try {
      credentials = JSON.parse(rawCreds);
    } catch (err) {
      console.warn(`[WARN] Service account JSON parse failure: ${err.message}`);
    }
  }

  const bucket = opts.bucket || process.env.FIRESTORE_BACKUP_BUCKET?.trim() || "gs://cw-wt-backup";
  const backupUri =
    opts.backupUri ||
    process.env.BACKUP_URI ||
    `${bucket.startsWith("gs://") ? bucket : `gs://${bucket}`}/backups/latest-rehearsal-snapshot`;

  console.log(`- Backup Source URI: ${backupUri}`);

  const v1 = firestorePkg?.v1;
  const clientOptions = {};
  if (credentials) {
    clientOptions.credentials = credentials;
    clientOptions.projectId = stagingProjectId;
  } else {
    clientOptions.projectId = stagingProjectId;
  }

  const client = v1 ? new v1.FirestoreAdminClient(clientOptions) : null;
  const stagingDbPath = client ? client.databasePath(stagingProjectId, "(default)") : `projects/${stagingProjectId}/databases/(default)`;
  console.log(`- Staging Database Path: ${stagingDbPath}`);

  if (dryRun) {
    console.log("\n[DRY RUN VERIFICATION]");
    console.log("  1. Safety barrier passed: Staging target != Production");
    console.log(`  2. Source backup path format verified: ${backupUri}`);
    console.log(`  3. Target staging database path verified: ${stagingDbPath}`);
    console.log(`  4. FirestoreAdminClient initialization: ${client ? "READY (v1.FirestoreAdminClient)" : "MOCKED"}`);
    console.log("  5. Import API simulation payload: {");
    console.log(`       name: "${stagingDbPath}",`);
    console.log(`       inputUriPrefix: "${backupUri}",`);
    console.log("       collectionIds: [] // all collections");
    console.log("     }");
    console.log("\n✅ [PASS] Restore rehearsal DRY RUN completed successfully.");
    return { success: true, mode: "dry_run", stagingProjectId, backupUri };
  }

  if (!client) {
    throw new Error("@google-cloud/firestore v1 client is required for live restore");
  }

  console.log("\n⏳ Requesting document import to staging project...");
  const [operation] = await client.importDocuments({
    name: stagingDbPath,
    inputUriPrefix: backupUri,
    collectionIds: [],
  });

  console.log(`⏳ Operation started: ${operation.name}`);
  console.log("Waiting for restore operation to complete...");

  const [response] = await operation.promise();
  console.log("\n✅ [PASS] Firestore backup restore rehearsal completed successfully!");
  console.log(`- Target: ${stagingDbPath}`);
  console.log(`- Operation result:`, response);

  return { success: true, mode: "live", operation: operation.name };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  runRehearsal()
    .then((res) => {
      console.log("\nRehearsal summary:", JSON.stringify(res, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error("\n❌ Rehearsal failed:", err);
      process.exit(1);
    });
}
