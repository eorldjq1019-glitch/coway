import { Timestamp, FieldPath, FieldValue } from "firebase-admin/firestore";
import { firestore } from "../server/_core/firestore.js";
import { purgeLeadRelated } from "../server/db/retentionScope.js";
import { isContractLead } from "../server/db/retention.ts";

function printHelp() {
  console.log(`
Usage: node --import tsx scripts/purge-related-for-purged-leads.ts [options]

Options:
  --apply            Execute actual purge and update documents. Defaults to dry-run.
  --project <id>     Required. Firebase project ID for environment check.
  --help             Show this help message.
`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help")) {
    printHelp();
    process.exit(0);
  }

  const apply = args.includes("--apply");
  const projectIdx = args.indexOf("--project");
  const projectId = projectIdx !== -1 ? args[projectIdx + 1] : process.env.FIREBASE_PROJECT_ID;

  if (!projectId) {
    console.error("Error: --project <id> is required.");
    process.exit(1);
  }

  console.log(`Starting purge-related-for-purged-leads (apply=${apply}, project=${projectId})...`);

  let processedCount = 0;
  let skippedCount = 0;
  let lastDoc: any = null;

  while (true) {
    let q: any = firestore.collection("consultationRequests").where("isPurged", "==", true).orderBy(FieldPath.documentId()).limit(100);
    if (lastDoc) {
      q = q.startAfter(lastDoc);
    }

    const snap = await q.get();
    if (!snap || !snap.docs || snap.docs.length === 0) break;

    for (const doc of snap.docs) {
      const data = doc.data();
      if (data?.relatedPurgedAt) {
        skippedCount++;
        continue;
      }

      processedCount++;
      const legalHold = typeof data?.retentionLegalHold === "boolean" ? data.retentionLegalHold : (isContractLead(data) ?? true);

      if (apply) {
        const r = await purgeLeadRelated(doc.id, { legalHold });
        if (r.errors.length === 0) {
          await doc.ref.update({
            relatedPurgedAt: Timestamp.now(),
            purgeIncomplete: FieldValue.delete(),
          });
          console.log(`Purged related for lead ${doc.id}`);
        } else {
          await doc.ref.update({ purgeIncomplete: true });
          console.error(`Partial errors for lead ${doc.id}: ${r.errors.join(", ")}`);
        }
      } else {
        console.log(`[Dry-Run] Would purge related for lead ${doc.id} (legalHold=${legalHold})`);
      }
    }

    lastDoc = snap.docs[snap.docs.length - 1];
    if (snap.docs.length < 100) break;
  }

  console.log(`Done. Target leads count: ${processedCount}, Already purged count: ${skippedCount}`);
}

main().catch(err => {
  console.error("Fatal error in script:", err);
  process.exit(1);
});
