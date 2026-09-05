import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { expireUnconfirmedAgentIntakes } from "./agentIntake.js";

export interface RetentionRunRecord {
  id: string;
  runAt: Date;
  retentionDays: number;
  cutoffDate: Date;
  processedCount: number;
  triggeredBy: string;
}

export async function getRetentionDays(): Promise<number> {
  try {
    const snap = await firestore.collection("systemConfigs").doc("retention").get();
    if (snap.exists) {
      const data = snap.data();
      if (typeof data?.retentionDays === "number") {
        return data.retentionDays;
      }
    }
  } catch {
    // fallback
  }
  return 365; // 기본 365일 (개인정보보호법 및 내부 규정)
}

export function computeCutoffDate(retentionDays: number, now: Date = new Date()): Date {
  return new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000);
}

export async function runLeadRetentionPurge(
  triggeredBy = "system",
  customRetentionDays?: number
): Promise<{ processedCount: number; cutoffDate: Date }> {
  const retentionDays = customRetentionDays ?? (await getRetentionDays());
  const now = new Date();
  const cutoffDate = computeCutoffDate(retentionDays, now);

  let processedCount = 0;

  for (let round = 0; round < 20; round++) {
    const snap = await firestore
      .collection("consultationRequests")
      .where("createdAt", "<=", Timestamp.fromDate(cutoffDate))
      .limit(100)
      .get();

    if (!snap || !snap.docs || snap.docs.length === 0) break;

    const batch = firestore.batch();
    let unpurgedInBatch = 0;

    for (const doc of snap.docs) {
      const data = doc.data();
      if (data.isPurged) continue;

      batch.set(
        doc.ref,
        {
          name: "***",
          phone: "010-****-****",
          email: data.email ? "***@***.***" : null,
          isPurged: true,
          purgedAt: Timestamp.fromDate(now),
          purgedReason: `보유기간(${retentionDays}일) 만료에 따른 자동 비식별 파기`,
        },
        { merge: true }
      );
      unpurgedInBatch++;
      processedCount++;
    }

    if (unpurgedInBatch > 0) {
      await batch.commit();
    } else {
      break;
    }

    if (snap.docs.length < 100) break;
  }

  try {
    const { expiredCount } = await expireUnconfirmedAgentIntakes();
    processedCount += expiredCount;
  } catch {
    // ignore
  }

  // Record retention run in retention_runs collection
  await firestore.collection("retention_runs").add({
    runAt: Timestamp.fromDate(now),
    retentionDays,
    cutoffDate: Timestamp.fromDate(cutoffDate),
    processedCount,
    triggeredBy,
  });

  return { processedCount, cutoffDate };
}

export async function purgeLeadImmediately(
  consultationId: string,
  optionsOrRequestedBy?: string | { reason?: string; actorId?: string }
): Promise<void> {
  const ref = firestore.collection("consultationRequests").doc(String(consultationId));
  const snap = await ref.get();
  if (!snap.exists) throw new Error("해당 상담 건을 찾을 수 없습니다.");

  const reason = typeof optionsOrRequestedBy === "object"
    ? optionsOrRequestedBy.reason || "customer_deletion_request"
    : optionsOrRequestedBy || "customer_deletion_request";

  const now = new Date();
  await ref.set(
    {
      name: "***",
      phone: "010-****-****",
      email: null,
      region: null,
      status: "deleted",
      leadStage: "lost",
      isPurged: true,
      purgedAt: Timestamp.fromDate(now),
      purgedReason: `고객 정보 삭제 요청에 따른 즉시 파기 (${reason})`,
      deletedAt: Timestamp.fromDate(now),
      updatedAt: Timestamp.fromDate(now),
    },
    { merge: true }
  );

  await firestore.collection("retention_runs").add({
    runAt: Timestamp.fromDate(now),
    retentionDays: 0,
    cutoffDate: Timestamp.fromDate(now),
    processedCount: 1,
    triggeredBy: `immediate_purge:${reason}`,
  });
}
