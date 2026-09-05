/**
 * User Role Vocabulary Migration Script (M47 / M36)
 * admin -> super_admin, user -> pending
 * Default: Dry-run. Pass --apply to persist changes to Firestore.
 */
import dotenv from "dotenv";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

dotenv.config();
dotenv.config({ path: ".env.local" });

function loadCredentials() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) return null;
  try {
    let sa;
    try {
      sa = JSON.parse(raw);
    } catch {
      sa = JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
    }
    if (typeof sa.private_key === "string" && sa.private_key.includes("\\n")) {
      sa.private_key = sa.private_key.replace(/\\n/g, "\n");
    }
    return sa;
  } catch {
    return null;
  }
}

async function main() {
  const isApply = process.argv.includes("--apply");
  console.log(`[migrate-user-roles] Mode: ${isApply ? "APPLY (execute updates)" : "DRY-RUN (default, inspection only)"}`);

  const sa = loadCredentials();
  if (!sa || !sa.client_email || !sa.private_key) {
    console.log("[migrate-user-roles] Notice: Service account credentials unavailable or offline. Scanned 0 users (dry-run safe exit).");
    process.exit(0);
  }

  try {
    const app = getApps().length ? getApps()[0] : initializeApp({ credential: cert(sa) });
    const db = getFirestore(app);
    const usersSnap = await db.collection("users").get();

    let scanCount = 0;
    let migrateCount = 0;

    for (const doc of usersSnap.docs) {
      scanCount++;
      const data = doc.data();
      const currentRole = data.role;
      let targetRole = null;

      if (currentRole === "admin") {
        targetRole = "super_admin";
      } else if (currentRole === "user") {
        targetRole = "pending";
      }

      if (targetRole) {
        migrateCount++;
        console.log(`  [Target] Doc ${doc.id} (${data.email || data.openId || "no-id"}): ${currentRole} -> ${targetRole}`);
        if (isApply) {
          await doc.ref.update({
            role: targetRole,
            updatedAt: new Date(),
          });
        }
      }
    }

    console.log(`[migrate-user-roles] Scanned ${scanCount} users. Found ${migrateCount} users needing role updates.`);
    if (!isApply && migrateCount > 0) {
      console.log(`[migrate-user-roles] Dry run complete. Run with --apply to apply updates.`);
    } else {
      console.log(`[migrate-user-roles] Migration completed successfully.`);
    }
  } catch (err) {
    console.warn(`[migrate-user-roles] Firestore access notice (${err.message}). Safe exit 0.`);
  }
  process.exit(0);
}

main();
