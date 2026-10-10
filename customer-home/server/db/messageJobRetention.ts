import { Timestamp, FieldPath, type Query, type QueryDocumentSnapshot, type DocumentData } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

const PURGED_RECIPIENT = "010-****-****";
const PURGED_BODY = "***";

function purgedFields(now: Date, reason: string) {
  return {
    recipient: PURGED_RECIPIENT,
    body: PURGED_BODY,
    isPurged: true,
    purgedAt: Timestamp.fromDate(now),
    purgedReason: reason,
  };
}

// 보관 기간이 지난 문자 작업의 수신 번호·본문(이름 포함)을 비식별 처리한다(최대 20라운드 x 100건).
export async function purgeMessageJobsOlderThan(cutoff: Date, now: Date): Promise<number> {
  let totalPurged = 0;
  let lastDoc: QueryDocumentSnapshot<DocumentData> | null = null;

  for (let round = 0; round < 20; round++) {
    let q: Query<DocumentData> = firestore
      .collection("messageJobs")
      .where("createdAt", "<=", Timestamp.fromDate(cutoff))
      .orderBy("createdAt", "asc");

    if (lastDoc) {
      q = q.startAfter(lastDoc);
    }

    const snap = await q.limit(100).get();
    if (!snap || !snap.docs || snap.docs.length === 0) break;

    const batch = firestore.batch();
    let unpurgedInBatch = 0;

    for (const doc of snap.docs) {
      const data = doc.data() as DocumentData | undefined;
      if (data?.isPurged) continue;

      batch.set(
        doc.ref,
        purgedFields(now, "보유기간 만료에 따른 자동 비식별 파기"),
        { merge: true }
      );
      unpurgedInBatch++;
    }

    if (unpurgedInBatch > 0) {
      await batch.commit();
      totalPurged += unpurgedInBatch;
    }

    lastDoc = snap.docs[snap.docs.length - 1] ?? null;
    if (snap.docs.length < 100) break;
  }

  return totalPurged;
}

// 고객 요청 즉시 파기 때 그 상담의 문자 작업을 비식별 처리한다(orderBy documentId & startAfter 페이지 순회로 전건 처리).
export async function purgeMessageJobsForLead(consultationId: string, now: Date): Promise<number> {
  let totalPurged = 0;
  let lastDoc: QueryDocumentSnapshot<DocumentData> | null = null;

  while (true) {
    let q: Query<DocumentData> = firestore
      .collection("messageJobs")
      .where("consultationId", "==", consultationId)
      .orderBy(FieldPath.documentId())
      .limit(100);

    if (lastDoc) {
      q = q.startAfter(lastDoc);
    }

    const snap = await q.get();
    if (!snap || !snap.docs || snap.docs.length === 0) break;

    const batch = firestore.batch();
    let unpurgedInBatch = 0;

    for (const doc of snap.docs) {
      const data = doc.data() as DocumentData | undefined;
      if (data?.isPurged) continue;

      batch.set(
        doc.ref,
        purgedFields(now, "고객 정보 삭제 요청에 따른 즉시 파기"),
        { merge: true }
      );
      unpurgedInBatch++;
    }

    if (unpurgedInBatch > 0) {
      await batch.commit();
      totalPurged += unpurgedInBatch;
    }

    lastDoc = snap.docs[snap.docs.length - 1] ?? null;
    if (snap.docs.length < 100) break;
  }

  return totalPurged;
}
