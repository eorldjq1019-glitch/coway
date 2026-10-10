import dotenv from "dotenv";
import { Timestamp, FieldPath, FieldValue } from "firebase-admin/firestore";
import { purgeLeadRelated } from "../server/db/retentionScope.js";
import { isContractLead } from "../server/db/retention.ts";

dotenv.config();
dotenv.config({ path: ".env.local" });

function loadCredentials(): { sa: Record<string, unknown>; projectId: string } {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) {
    console.error("자격증명 없음: FIREBASE_SERVICE_ACCOUNT_JSON 환경변수가 필요합니다.");
    process.exit(2);
  }
  let sa: Record<string, unknown> = {};
  try {
    sa = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    try {
      sa = JSON.parse(Buffer.from(raw, "base64").toString("utf8")) as Record<string, unknown>;
    } catch (e) {
      console.error(`자격증명 없음: 서비스계정 파싱 실패 - ${e instanceof Error ? e.message : String(e)}`);
      process.exit(2);
    }
  }
  if (!sa.client_email || !sa.private_key) {
    console.error("자격증명 없음: client_email 또는 private_key 누락");
    process.exit(2);
  }
  const projectId = (typeof sa.project_id === "string" ? sa.project_id : "") || process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || "";
  if (!projectId) {
    console.error("자격증명 없음: project_id 확인 불가");
    process.exit(2);
  }
  return { sa, projectId };
}

function printHelp() {
  console.log(`
Usage: node --import tsx scripts/purge-related-for-purged-leads.ts [options]

Options:
  --apply            Execute actual purge and update documents. Defaults to dry-run.
  --project <id>     Required with --apply. Firebase project ID for environment check.
  --help             Show this help message.
`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    process.exit(0);
  }

  const apply = args.includes("--apply");
  const projectIdx = args.indexOf("--project");
  const cliProjectId = projectIdx !== -1 ? args[projectIdx + 1] : undefined;

  if (apply) {
    if (!cliProjectId) {
      console.error("Error: --apply requires --project <id>");
      process.exit(2);
    }
    const { projectId: saProjectId } = loadCredentials();
    if (cliProjectId !== saProjectId) {
      console.error(`Error: --project (${cliProjectId}) does not match service account project_id (${saProjectId})`);
      process.exit(2);
    }
  }

  const { firestore } = await import("../server/_core/firestore.js");

  let scanned = 0;
  let candidates = 0;
  let written = 0;
  let errors = 0;
  let lastDoc: any = null;

  while (true) {
    let q: any = firestore.collection("consultationRequests").where("isPurged", "==", true).orderBy(FieldPath.documentId()).limit(100);
    if (lastDoc) {
      q = q.startAfter(lastDoc);
    }

    const snap = await q.get();
    if (!snap || !snap.docs || snap.docs.length === 0) break;

    for (const doc of snap.docs) {
      scanned++;
      const data = doc.data();
      if (data?.relatedPurgedAt) {
        continue;
      }

      candidates++;
      const legalHold = typeof data?.retentionLegalHold === "boolean" ? data.retentionLegalHold : (isContractLead(data) ?? true);

      if (apply) {
        try {
          const r = await purgeLeadRelated(doc.id, { legalHold });
          if (r.errors.length === 0) {
            await doc.ref.update({
              relatedPurgedAt: Timestamp.now(),
              purgeIncomplete: FieldValue.delete(),
            });
            written++;
          } else {
            await doc.ref.update({ purgeIncomplete: true });
            errors++;
          }
        } catch (err) {
          console.error(`Error purging lead ${doc.id}:`, err);
          errors++;
        }
      }
    }

    lastDoc = snap.docs[snap.docs.length - 1];
    if (snap.docs.length < 100) break;
  }

  const summary = { scanned, candidates, written, errors };
  console.log(JSON.stringify(summary, null, 2));

  if (apply && errors > 0) {
    process.exit(1);
  }
}

main().catch(err => {
  console.error("Fatal error in script:", err);
  process.exit(1);
});

