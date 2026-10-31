import dotenv from "dotenv";
import { Timestamp, FieldPath, FieldValue } from "firebase-admin/firestore";
import { purgeLeadRelated } from "../server/db/retentionScope.js";
import { isContractLead } from "../server/db/retention.ts";

dotenv.config();
dotenv.config({ path: ".env.local" });

export function loadCredentials(): { sa: Record<string, unknown>; projectId: string } {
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
    } catch {
      console.error("자격증명 없음: FIREBASE_SERVICE_ACCOUNT_JSON 을 JSON 으로 읽지 못했습니다(값은 출력하지 않습니다).");
      process.exit(2);
    }
  }
  const projectId = (typeof sa.project_id === "string" ? sa.project_id : "") || process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || "";
  if (!projectId) {
    console.error("자격증명 없음: project_id 확인 불가");
    process.exit(2);
  }
  return { sa, projectId };
}

export function printHelp() {
  console.log(`\nUsage: npx tsx scripts/purge-related-for-purged-leads.ts [options]\n\nOptions:\n  --apply            Execute actual purge. Defaults to dry-run (0 writes).\n  --rerun-done       Include documents with relatedPurgedAt already set.\n  --project <id>     Required with --apply. Firebase project ID.\n  --help             Show help.\n`);
}

export interface RemainingPIICounts {
  activitiesWithBody: number;
  statusHistoryWithNote: number;
  partnerBankAccountExists: number;
  partnerDocumentsCount: number;
  referralCodesWithOwnerName: number;
  totalRemaining: number;
}

export async function inspectRemainingPII(db: any, docId: string, data: any): Promise<RemainingPIICounts> {
  let actCount = 0;
  try {
    const actSnap = await db.collection("consultationActivities").where("consultationId", "==", docId).get();
    for (const d of actSnap?.docs || []) {
      const b = d.data()?.body;
      if (typeof b === "string" && b.trim() !== "" && b !== "***") actCount++;
    }
  } catch {}

  let noteCount = 0;
  if (Array.isArray(data?.statusHistory)) {
    for (const item of data.statusHistory) {
      if (item?.note !== undefined && item?.note !== null && String(item.note).trim() !== "") noteCount++;
    }
  }

  let bankAcc = 0;
  try {
    const bSnap = await db.collection("partnerBankAccounts").doc(docId).get();
    if (bSnap?.exists) bankAcc = 1;
  } catch {}

  let docCount = 0;
  try {
    const pdSnap = await db.collection("partner_documents").where("partnerId", "==", docId).get();
    docCount = pdSnap?.docs?.length || 0;
  } catch {}

  let refOwner = 0;
  try {
    const rcSnap = await db.collection("referralCodes").where("partnerId", "==", docId).get();
    for (const d of rcSnap?.docs || []) {
      const o = d.data()?.ownerName;
      if (o !== undefined && o !== null && String(o).trim() !== "") refOwner++;
    }
  } catch {}

  const total = actCount + noteCount + bankAcc + docCount + refOwner;
  return {
    activitiesWithBody: actCount,
    statusHistoryWithNote: noteCount,
    partnerBankAccountExists: bankAcc,
    partnerDocumentsCount: docCount,
    referralCodesWithOwnerName: refOwner,
    totalRemaining: total,
  };
}

export async function runPurgeRelatedForPurgedLeads(
  options: { apply?: boolean; rerunDone?: boolean; project?: string },
  customDb?: any
) {
  const { apply = false, rerunDone = false, project: cliProjectId } = options;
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

  let db = customDb;
  if (!db) {
    const { firestore } = await import("../server/_core/firestore.js");
    db = firestore;
  }

  let scanned = 0; let candidates = 0; let written = 0; let errors = 0;
  let lastDoc: any = null;
  const dryRunDetails: Array<{ idTail: string; remaining: RemainingPIICounts }> = [];

  while (true) {
    let q: any = db.collection("consultationRequests").where("isPurged", "==", true).orderBy(FieldPath.documentId()).limit(100);
    if (lastDoc) q = q.startAfter(lastDoc);

    const snap = await q.get();
    if (!snap?.docs || snap.docs.length === 0) break;

    for (const doc of snap.docs) {
      scanned++;
      const data = doc.data();
      if (data?.relatedPurgedAt && !rerunDone) continue;

      candidates++;
      const idTail = doc.id.length > 4 ? doc.id.slice(-4) : doc.id;

      if (!apply) {
        const remaining = await inspectRemainingPII(db, doc.id, data);
        dryRunDetails.push({ idTail, remaining });
      } else {
        const legalHold = typeof data?.retentionLegalHold === "boolean" ? data.retentionLegalHold : (isContractLead(data) ?? true);
        try {
          const r = await purgeLeadRelated(doc.id, { legalHold });
          if (r.errors.length === 0) {
            await doc.ref.update({ relatedPurgedAt: Timestamp.now(), purgeIncomplete: FieldValue.delete() });
            written++;
          } else {
            await doc.ref.update({ purgeIncomplete: true });
            errors++;
          }
        } catch (err) {
          console.error(`Error purging lead ${idTail}:`, err instanceof Error ? err.message : String(err));
          errors++;
        }
      }
    }
    lastDoc = snap.docs[snap.docs.length - 1];
    if (snap.docs.length < 100) break;
  }

  if (!apply) {
    console.log("=== Dry-run Remaining PII Summary (0 writes) ===");
    for (const item of dryRunDetails) {
      console.log(`Lead [..${item.idTail}]: totalRemaining=${item.remaining.totalRemaining} (activities=${item.remaining.activitiesWithBody}, statusNote=${item.remaining.statusHistoryWithNote}, bankAcc=${item.remaining.partnerBankAccountExists}, partnerDocs=${item.remaining.partnerDocumentsCount}, referralOwner=${item.remaining.referralCodesWithOwnerName})`);
    }
  }

  const summary = { scanned, candidates, written, errors, dryRun: !apply };
  console.log(JSON.stringify(summary, null, 2));
  if (apply && errors > 0) process.exit(1);
  return summary;
}

if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("purge-related-for-purged-leads.ts")) {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    process.exit(0);
  }
  const apply = args.includes("--apply");
  const rerunDone = args.includes("--rerun-done");
  const projectIdx = args.indexOf("--project");
  const project = projectIdx !== -1 ? args[projectIdx + 1] : undefined;
  runPurgeRelatedForPurgedLeads({ apply, rerunDone, project }).catch((err) => {
    console.error("Fatal error:", err);
    process.exit(1);
  });
}
