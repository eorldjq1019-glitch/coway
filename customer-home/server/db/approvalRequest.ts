import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";

export async function requestApprovalOnce(user: {
  openId: string;
  name?: string | null;
  email?: string | null;
  branchId?: string | null;
}): Promise<{ success: true }> {
  const userRef = firestore.collection("users").doc(user.openId);
  const now = Date.now();
  const slot = Math.floor(now / (10 * 60 * 1000));
  const notifDocId = `approval_${user.openId}_${slot}`;
  const notifRef = firestore.collection("operatorNotifications").doc(notifDocId);

  await firestore.runTransaction(async (tx) => {
    const userSnap = await tx.get(userRef);
    const lastRequest = userSnap.data()?.lastApprovalRequestAt;
    if (lastRequest) {
      const lastMs = lastRequest.toMillis ? lastRequest.toMillis() : new Date(lastRequest).getTime();
      if (now - lastMs < 10 * 60 * 1000) {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "재승인 요청은 10분에 1회만 가능합니다." });
      }
    }

    const nowDate = new Date(now);
    tx.update(userRef, { lastApprovalRequestAt: Timestamp.fromMillis(now) });
    tx.create(notifRef, {
      type: "system",
      title: "승인 재요청",
      message: `${user.name || user.email}님이 계정 승인을 재요청했습니다.`,
      recipientId: null,
      targetRoles: ["president", "super_admin"],
      branchId: user.branchId ?? null,
      readBy: [],
      consultationId: null,
      createdAt: Timestamp.fromDate(nowDate),
      updatedAt: Timestamp.fromDate(nowDate),
    });
  });

  return { success: true };
}
