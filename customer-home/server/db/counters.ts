import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

export type CounterDomain = "consultation" | "estimate" | "recruitment" | "contract";

const PREFIX_MAP: Record<CounterDomain, string> = {
  consultation: "CS",
  estimate: "EST",
  recruitment: "REC",
  contract: "CTR",
};

/**
 * Firestore 트랜잭션 기반의 원자적 일련번호 채번 엔진
 * 형식: {PREFIX}-{YYYY}-{SEQ(4자리)} (예: CS-2026-0001)
 */
export async function getNextSequenceNumber(domain: CounterDomain): Promise<string> {
  const prefix = PREFIX_MAP[domain] ?? "DOC";
  const now = new Date();
  const year = now.getFullYear();
  const docKey = `${domain}_${year}`;
  const counterRef = firestore.collection("docCounters").doc(docKey);

  let nextVal = 1;

  await firestore.runTransaction(async (transaction) => {
    const doc = await transaction.get(counterRef);
    if (!doc.exists) {
      transaction.set(counterRef, {
        domain,
        year,
        currentSeq: 1,
        updatedAt: FieldValue.serverTimestamp(),
      });
      nextVal = 1;
    } else {
      const data = doc.data();
      const current = typeof data?.currentSeq === "number" ? data.currentSeq : 0;
      nextVal = current + 1;
      transaction.update(counterRef, {
        currentSeq: nextVal,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  });

  const paddedSeq = String(nextVal).padStart(4, "0");
  return `${prefix}-${year}-${paddedSeq}`;
}

export async function getCurrentSequence(domain: CounterDomain): Promise<number> {
  const now = new Date();
  const year = now.getFullYear();
  const docKey = `${domain}_${year}`;
  const counterRef = firestore.collection("docCounters").doc(docKey);
  const doc = await counterRef.get();
  if (!doc.exists) return 0;
  const data = doc.data();
  return typeof data?.currentSeq === "number" ? data.currentSeq : 0;
}

export async function getNextConsultationQuoteNumber(consultationId: string): Promise<number> {
  const counterRef = firestore.collection("docCounters").doc(`quote_${consultationId}`);
  let nextVal = 1;
  if (typeof firestore.runTransaction !== "function") {
    const doc = await counterRef.get();
    if (!doc.exists) {
      await counterRef.set({ domain: "consultationQuote", consultationId, currentSeq: 1, updatedAt: FieldValue.serverTimestamp() });
      return 1;
    }
    const data = doc.data();
    const current = typeof data?.currentSeq === "number" ? data.currentSeq : 0;
    nextVal = current + 1;
    if (typeof (counterRef as any).update === "function") {
      await (counterRef as any).update({ currentSeq: nextVal, updatedAt: FieldValue.serverTimestamp() });
    } else {
      await counterRef.set({ currentSeq: nextVal, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    }
    return nextVal;
  }
  await firestore.runTransaction(async (transaction) => {
    const doc = await transaction.get(counterRef);
    if (!doc.exists) {
      transaction.set(counterRef, {
        domain: "consultationQuote",
        consultationId,
        currentSeq: 1,
        updatedAt: FieldValue.serverTimestamp(),
      });
      nextVal = 1;
    } else {
      const data = doc.data();
      const current = typeof data?.currentSeq === "number" ? data.currentSeq : 0;
      nextVal = current + 1;
      transaction.update(counterRef, {
        currentSeq: nextVal,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  });
  return nextVal;
}

