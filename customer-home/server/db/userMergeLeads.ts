import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

/** 직원 병합 시 담당 상담을 두 담당 필드(assigneeId·assignedToUserId) 모두 남김없이 이관한다. */
export async function reassignLeads(fromOpenId: string, toOpenId: string, pageSize = 400): Promise<number> {
  let moved = 0;
  for (const field of ["assigneeId", "assignedToUserId"]) {
    for (;;) {
      const snap = await firestore.collection("consultationRequests").where(field, "==", fromOpenId).limit(pageSize).get();
      if (snap.empty) break;
      const batch = firestore.batch();
      for (const doc of snap.docs) batch.update(doc.ref, { [field]: toOpenId, updatedAt: Timestamp.fromDate(new Date()) });
      await batch.commit();
      moved += snap.docs.length;
    }
  }
  return moved;
}
