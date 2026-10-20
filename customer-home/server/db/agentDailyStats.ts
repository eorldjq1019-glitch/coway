import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { ymdKst } from "../../shared/kst.js";
import { isWon } from "../../shared/leadOutcome.js";

export async function incrementTodayCalls(openId: string): Promise<void> {
  const date = ymdKst();
  await firestore
    .collection("agentAttendances")
    .doc(`${openId}_${date}`)
    .set({ openId, date, dailyCallsCompleted: FieldValue.increment(1), updatedAt: new Date() }, { merge: true });
}

export async function getTodayCallCounts(openIds: string[]): Promise<Map<string, number>> {
  const date = ymdKst();
  const out = new Map<string, number>();
  const snaps = await Promise.all(
    openIds.map((id) => firestore.collection("agentAttendances").doc(`${id}_${date}`).get())
  );
  snaps.forEach((snap, i) => {
    out.set(openIds[i], snap.exists ? Number(snap.data()?.dailyCallsCompleted) || 0 : 0);
  });
  return out;
}

export async function getMonthlyWonRevenue(): Promise<Map<string, number>> {
  const monthStart = new Date(`${ymdKst().slice(0, 7)}-01T00:00:00+09:00`);
  const snap = await firestore
    .collection("consultationRequests")
    .where("wonAt", ">=", Timestamp.fromDate(monthStart))
    .limit(5000) // ponytail: 월 5000건 상한, 넘으면 페이지 나눠 합산
    .get();
  const out = new Map<string, number>();
  for (const doc of snap.docs) {
    const d = doc.data();
    if (!isWon(d)) continue;
    const owner = d.assigneeId ?? d.assignedToUserId;
    if (!owner) continue;
    const fee = Number(d.quoteSnapshot?.monthlyFee ?? d.planJson?.monthlyTotal) || 0;
    out.set(owner, (out.get(owner) ?? 0) + fee);
  }
  return out;
}
