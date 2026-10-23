import { FieldPath, FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { purgeMessageJobsForLead } from "./messageJobRetention.js";
import { LEAD_DOC_DELETE_FIELDS, LEAD_DOC_DELETE_NESTED } from "./retentionScopeFields.js";

export interface RelatedPurgeCounts {
  consultationDoc: number; intakePackets: number; sensitiveEnvelopes: number;
  satisfactionSurveys: number; appointments: number; referralUsages: number;
  consultationActivities: number; subActivities: number; subMessages: number;
  subEstimates: number; consultationNotes: number; consultationEvents: number;
  leadGuards: number; partnerLeadGuards: number; partnerLeadAliases: number; messageJobs: number; operatorNotifications: number;
  legalHold: boolean; errors: string[];
}

async function forEachPage(queryBuilder: () => any, fn: (docs: any[]) => Promise<void>, onDoc?: (doc: any) => void): Promise<void> {
  let lastDoc: any = null;
  while (true) {
    let q = queryBuilder().orderBy(FieldPath.documentId()).limit(300);
    if (lastDoc) q = q.startAfter(lastDoc);
    const snap = await q.get();
    if (!snap || !snap.docs || snap.docs.length === 0) break;
    if (onDoc) { for (const doc of snap.docs) onDoc(doc); }
    await fn(snap.docs);
    lastDoc = snap.docs[snap.docs.length - 1];
    if (snap.docs.length < 300) break;
  }
}

async function batchUpdateDocs(docs: any[], updateObj: any, counter: (n: number) => void) {
  let batch = firestore.batch();
  let count = 0;
  for (const doc of docs) {
    batch.update(doc.ref, typeof updateObj === "function" ? updateObj(doc) : updateObj);
    count++;
    counter(1);
    if (count >= 400) { await batch.commit(); batch = firestore.batch(); count = 0; }
  }
  if (count > 0) await batch.commit();
}

async function batchDeleteDocs(docs: any[], counter: (n: number) => void) {
  let batch = firestore.batch();
  let count = 0;
  for (const doc of docs) {
    batch.delete(doc.ref);
    count++;
    counter(1);
    if (count >= 400) { await batch.commit(); batch = firestore.batch(); count = 0; }
  }
  if (count > 0) await batch.commit();
}

export async function purgeLeadRelated(cId: string, opts: { legalHold: boolean }): Promise<RelatedPurgeCounts> {
  const counts: RelatedPurgeCounts = {
    consultationDoc: 0, intakePackets: 0, sensitiveEnvelopes: 0, satisfactionSurveys: 0,
    appointments: 0, referralUsages: 0, consultationActivities: 0, subActivities: 0,
    subMessages: 0, subEstimates: 0, consultationNotes: 0, consultationEvents: 0,
    leadGuards: 0, partnerLeadGuards: 0, partnerLeadAliases: 0, messageJobs: 0, operatorNotifications: 0, legalHold: opts.legalHold, errors: [],
  };

  // a. Consultation doc
  try {
    const docRef = firestore.collection("consultationRequests").doc(cId);
    const snap = await docRef.get();
    if (snap.exists) {
      const uData: Record<string, any> = { name: "***", email: null, region: null, retentionLegalHold: opts.legalHold };
      for (const f of LEAD_DOC_DELETE_FIELDS) uData[f] = FieldValue.delete();
      delete uData.region;
      uData.region = null;
      await docRef.update(uData);
      const fpArgs: any[] = [];
      for (const fp of LEAD_DOC_DELETE_NESTED) fpArgs.push(fp, FieldValue.delete());
      if (fpArgs.length > 0) await (docRef.update as any)(...fpArgs);
      counts.consultationDoc = 1;
    }
  } catch (err: any) {
    if (err?.code !== 5) {
      counts.errors.push("consultationDoc");
    }
  }

  // b. intakePackets & sensitiveEnvelopes
  if (!opts.legalHold) {
    for (const [col, key] of [["intakePackets", "intakePackets"], ["sensitiveEnvelopes", "sensitiveEnvelopes"]] as const) {
      try {
        const snap = await firestore.collection(col).doc(cId).get();
        if (snap.exists) { await snap.ref.delete(); counts[key] = 1; }
      } catch { counts.errors.push(key); }
    }
  }

  // c. satisfactionSurveys
  try {
    const snap = await firestore.collection("satisfactionSurveys").doc(cId).get();
    if (snap.exists) {
      await snap.ref.update({ comment: FieldValue.delete(), customerName: FieldValue.delete() });
      counts.satisfactionSurveys = 1;
    }
  } catch { counts.errors.push("satisfactionSurveys"); }

  // d. appointments
  try {
    await forEachPage(() => firestore.collection("appointments").where("consultationId", "==", cId),
      docs => batchUpdateDocs(docs, { customerName: "***", phone: "010-****-****", address: FieldValue.delete(), notes: FieldValue.delete(), isPurged: true }, n => counts.appointments += n));
  } catch { counts.errors.push("appointments"); }

  // e. referralUsages
  try {
    await forEachPage(() => firestore.collection("referralUsages").where("consultationId", "==", cId),
      docs => batchUpdateDocs(docs, { customerName: FieldValue.delete() }, n => counts.referralUsages += n));
  } catch { counts.errors.push("referralUsages"); }

  // f. consultationActivities
  try {
    const actorIpFp = new FieldPath("metadataJson", "actorIp");
    await forEachPage(() => firestore.collection("consultationActivities").where("consultationId", "==", cId),
      async docs => { for (const d of docs) { await (d.ref.update as any)(actorIpFp, FieldValue.delete()); counts.consultationActivities++; } });
  } catch { counts.errors.push("consultationActivities"); }

  // g. activities, messages, estimates
  try {
    await forEachPage(() => firestore.collection("consultationRequests").doc(cId).collection("activities"),
      docs => batchUpdateDocs(docs, { note: FieldValue.delete(), metadata: FieldValue.delete() }, n => counts.subActivities += n));
  } catch { counts.errors.push("subActivities"); }

  try {
    await forEachPage(() => firestore.collection("consultationRequests").doc(cId).collection("messages"),
      docs => batchUpdateDocs(docs, { text: "***", senderName: FieldValue.delete() }, n => counts.subMessages += n));
  } catch { counts.errors.push("subMessages"); }

  if (!opts.legalHold) {
    try {
      await forEachPage(() => firestore.collection("consultationRequests").doc(cId).collection("estimates"),
        docs => batchUpdateDocs(docs, { notes: FieldValue.delete() }, n => counts.subEstimates += n));
    } catch { counts.errors.push("subEstimates"); }
  }

  // h. consultationNotes & consultationEvents
  try {
    await forEachPage(() => firestore.collection("consultationNotes").where("consultationId", "==", cId),
      docs => batchUpdateDocs(docs, { body: FieldValue.delete() }, n => counts.consultationNotes += n));
  } catch { counts.errors.push("consultationNotes"); }

  try {
    await forEachPage(() => firestore.collection("consultationEvents").where("consultationId", "==", cId),
      docs => batchUpdateDocs(docs, { detail: FieldValue.delete() }, n => counts.consultationEvents += n));
  } catch { counts.errors.push("consultationEvents"); }

  // i. leadGuards
  try {
    await forEachPage(() => firestore.collection("leadGuards").where("consultationId", "==", cId),
      docs => batchDeleteDocs(docs, n => counts.leadGuards += n));
  } catch { counts.errors.push("leadGuards"); }

  try {
    await forEachPage(() => firestore.collection("partnerLeadGuards").where("consultationId", "==", cId),
      docs => batchDeleteDocs(docs, n => counts.partnerLeadGuards += n));
  } catch { counts.errors.push("partnerLeadGuards"); }

  try {
    await forEachPage(() => firestore.collection("partnerLeadAliases").where("consultationId", "==", cId),
      docs => batchDeleteDocs(docs, n => counts.partnerLeadAliases += n));
  } catch { counts.errors.push("partnerLeadAliases"); }

  // j. messageJobs
  try { await purgeMessageJobsForLead(cId, new Date()); counts.messageJobs = 1; } catch { counts.errors.push("messageJobs"); }

  // k. operatorNotifications
  try {
    const seen = new Set<string>();
    await forEachPage(
      () => firestore.collection("operatorNotifications").where("consultationId", "==", cId),
      docs => batchUpdateDocs(docs, { message: "***" }, n => { counts.operatorNotifications += n; }),
      d => seen.add(d.id)
    );
    await forEachPage(
      () => firestore.collection("operatorNotifications").where("entityId", "==", cId),
      docs => {
        const filtered = docs.filter(d => {
          if (seen.has(d.id)) return false;
          const data = d.data();
          return data?.entityType === "consultation";
        });
        return batchUpdateDocs(filtered, { message: "***" }, n => { counts.operatorNotifications += n; });
      }
    );
  } catch { counts.errors.push("operatorNotifications"); }

  try {
    const failed = await (await import("./leadVaultPurge.js")).purgeLeadBackupCopies(cId);
    for (const name of failed) counts.errors.push("backup:" + name);
  } catch { counts.errors.push("backup:import"); }

  return counts;
}

