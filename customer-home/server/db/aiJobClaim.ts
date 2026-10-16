import { randomUUID } from "node:crypto";
import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc } from "./admin.shared.js";

export type ClaimAiJobResult =
  | { claimed: true; owner: string; busy?: false; result?: undefined }
  | { claimed: false; busy: true; owner?: undefined; result?: undefined }
  | { claimed: false; busy?: false; result: any; owner?: undefined };

export async function claimAiJob(kind: string, hash: string): Promise<ClaimAiJobResult> {
  const docId = `${kind}_${hash}`;
  const docRef = firestore.collection("aiJobs").doc(docId);
  return firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    const now = Date.now();
    if (!snap.exists) {
      const owner = randomUUID();
      tx.set(docRef, { status: "processing", owner, startedAt: new Date(now) });
      return { claimed: true, owner };
    }
    const data = snap.data() ?? {};
    if (data.status === "done") {
      return { claimed: false, result: data.result };
    }
    if (data.status === "processing") {
      const started = data.startedAt?.toDate ? data.startedAt.toDate().getTime() : (data.startedAt instanceof Date ? data.startedAt.getTime() : (typeof data.startedAt === "number" ? data.startedAt : now));
      const ageMs = now - started;
      if (ageMs <= 2 * 60 * 1000) {
        return { claimed: false, busy: true };
      }
      const newOwner = randomUUID();
      tx.set(docRef, { status: "processing", owner: newOwner, startedAt: new Date(now) });
      return { claimed: true, owner: newOwner };
    }
    const newOwner = randomUUID();
    tx.set(docRef, { status: "processing", owner: newOwner, startedAt: new Date(now) });
    return { claimed: true, owner: newOwner };
  });
}

export async function finishAiJob(kind: string, hash: string, owner: string, result: any): Promise<void> {
  const docId = `${kind}_${hash}`;
  const docRef = firestore.collection("aiJobs").doc(docId);
  await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists) return;
    const data = snap.data() ?? {};
    if (data.owner === owner) {
      tx.update(docRef, toFirestoreDoc({ status: "done", result, finishedAt: new Date() }));
    }
  });
}

export async function failAiJob(kind: string, hash: string, owner: string): Promise<void> {
  const docId = `${kind}_${hash}`;
  const docRef = firestore.collection("aiJobs").doc(docId);
  await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists) return;
    const data = snap.data() ?? {};
    if (data.owner === owner) {
      tx.delete(docRef);
    }
  });
}
