import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "./collections.js";

// 추천 코드를 바꿀 때 발급 코드(issuedReferralCode)도 함께 새 코드로 옮긴다. 유입 코드(referralCode) 이전은 호출부가 한다.
export async function migrateIssuedReferralCode(
  batch: FirebaseFirestore.WriteBatch,
  oldCode: string,
  newCode: string,
): Promise<number> {
  const snap = await firestore.collection(CONSULTATIONS).where("issuedReferralCode", "==", oldCode).limit(100).get();
  for (const doc of snap.docs) batch.update(doc.ref, { issuedReferralCode: newCode });
  return snap.size;
}
