import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";

export async function assertRewardMonthOpen(tx: any, ym?: string | null): Promise<void> {
  if (!ym) return;
  const monthRef = firestore.collection("settlements").doc(ym);
  const monthSnap = await tx.get(monthRef);
  const data = monthSnap.exists ? monthSnap.data() : null;
  const status = data?.status;
  if (status === "closed" || status === "confirmed" || status === "paid") {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "마감된 달의 보상입니다. 정산 화면의 '확정 후 취소'를 쓰세요",
    });
  }
}
