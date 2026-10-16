import crypto from "crypto";
import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

export const CRON_LEASE_COLLECTION = "cron_leases";

export interface CronLeaseAcquired {
  ok: true;
  owner: string;
}

export interface CronLeaseRejected {
  ok: false;
}

export type CronLeaseResult = CronLeaseAcquired | CronLeaseRejected;

export async function acquireCronLease(name: string, ttlMs: number): Promise<CronLeaseResult> {
  if (!firestore?.runTransaction) {
    throw new Error("runTransaction is required to acquire cron lease");
  }

  const docRef = firestore.collection(CRON_LEASE_COLLECTION).doc(name);
  const owner = crypto.randomUUID();
  const now = Date.now();

  return await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (snap?.exists) {
      const data = snap.data();
      const expiresAt = data?.expiresAt?.toDate
        ? data.expiresAt.toDate().getTime()
        : (data?.expiresAt ? new Date(data.expiresAt).getTime() : 0);
      if (expiresAt > now) {
        return { ok: false };
      }
    }
    const expiresDate = new Date(now + ttlMs);
    tx.set(docRef, {
      owner,
      expiresAt: Timestamp.fromDate(expiresDate),
      updatedAt: Timestamp.fromDate(new Date(now)),
    });
    return { ok: true, owner };
  });
}

export async function releaseCronLease(name: string, owner: string): Promise<void> {
  if (!firestore?.runTransaction) {
    throw new Error("runTransaction is required to release cron lease");
  }

  const docRef = firestore.collection(CRON_LEASE_COLLECTION).doc(name);

  await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (snap?.exists && snap.data()?.owner === owner) {
      tx.delete(docRef);
    }
  });
}
