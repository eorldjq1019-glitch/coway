import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import {
  encryptSensitiveData,
  decryptSensitiveData,
} from "../_core/sensitiveEnvelope.js";

export const HQ_BLOB_MAX_BYTES = 380_000;

function toTimestamp(val: number | Date | Timestamp): Timestamp {
  if (val instanceof Timestamp) return val;
  if (typeof val === "number") return Timestamp.fromMillis(val);
  if (val instanceof Date) return Timestamp.fromDate(val);
  return Timestamp.now();
}

export async function saveHqReportBlob(
  token: string,
  buffer: Buffer,
  meta: { filename: string; expiresAt: Date | number | Timestamp }
): Promise<void> {
  if (buffer.length > HQ_BLOB_MAX_BYTES) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "기간을 줄여 다시 내보내 주세요(파일이 너무 큽니다).",
    });
  }

  const enc = encryptSensitiveData(buffer.toString("base64"));
  const expiresAtTs = toTimestamp(meta.expiresAt);

  await firestore.collection("hqReportBlobs").doc(token).set({
    cipherText: enc.cipherText,
    iv: enc.iv,
    authTag: enc.authTag,
    filename: meta.filename,
    expiresAt: expiresAtTs,
    createdAt: Timestamp.now(),
  });
}

export async function takeHqReportBlob(
  token: string
): Promise<{ buffer: Buffer; filename: string } | null> {
  const docRef = firestore.collection("hqReportBlobs").doc(token);
  const data = await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists) return null;
    const docData = snap.data();
    if (!docData) return null;

    let isExpired = false;
    if (docData.expiresAt) {
      const expDate =
        typeof docData.expiresAt.toDate === "function"
          ? docData.expiresAt.toDate()
          : new Date(docData.expiresAt);
      if (Date.now() > expDate.getTime()) {
        isExpired = true;
      }
    }

    tx.delete(docRef);
    if (isExpired) return null;
    return docData;
  });

  if (!data) return null;

  const base64 = decryptSensitiveData({
    cipherText: data.cipherText,
    iv: data.iv,
    authTag: data.authTag,
  });

  return {
    buffer: Buffer.from(base64, "base64"),
    filename: data.filename,
  };
}

export async function purgeExpiredHqReportBlobs(
  now: Date = new Date()
): Promise<number> {
  const nowTs = toTimestamp(now);
  const snap = await firestore
    .collection("hqReportBlobs")
    .where("expiresAt", "<", nowTs)
    .limit(200)
    .get();

  if (snap.empty || !snap.docs || snap.docs.length === 0) return 0;

  if (typeof firestore.batch === "function") {
    const batch = firestore.batch();
    for (const doc of snap.docs) {
      batch.delete(doc.ref);
    }
    await batch.commit();
  } else {
    await Promise.all(
      snap.docs.map(
        (doc) =>
          doc.ref?.delete?.() ??
          firestore.collection("hqReportBlobs").doc(doc.id).delete()
      )
    );
  }

  return snap.size ?? snap.docs.length;
}
