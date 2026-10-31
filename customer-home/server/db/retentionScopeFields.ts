import { FieldPath, FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

export async function forEachPage(queryBuilder: () => any, fn: (docs: any[]) => Promise<void>, onDoc?: (doc: any) => void): Promise<void> {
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

export async function batchUpdateDocs(docs: any[], updateObj: any, counter: (n: number) => void) {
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

export async function batchDeleteDocs(docs: any[], counter: (n: number) => void) {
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

export const LEAD_DOC_DELETE_FIELDS = [
  "customerName", "birthOrRegNo", "installationAddress", "installAddress",
  "address", "region", "phoneHash", "operatorNote", "callbackNote",
  "portalToken", "portalExpiresAt", "confirmationToken", "completionToken",
  "customerToken", "newPortalToken", "portalUrl", "portalTokenHash",
  "confirmationTokenHash", "completionTokenHash", "customerTokenHash", "newPortalTokenHash",
] as const;

export const LEAD_DOC_DELETE_NESTED = [
  new FieldPath("remoteRequest", "installAddress"),
  new FieldPath("contactPreference", "note"),
  new FieldPath("satisfaction", "comment"),
] as const;
