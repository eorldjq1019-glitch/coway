import { firestore } from "../_core/firestore.js";
import { USERS } from "../../shared/collections.js";

// assignedToUserId 는 users 문서 id(옛 데이터) 또는 openId(PH27 이후)일 수 있다. 문서 id 로 먼저 찾고, 없으면 openId 로 찾는다.
export async function lookupUserName(idOrOpenId: string | number | null | undefined): Promise<string | null> {
  if (idOrOpenId === null || idOrOpenId === undefined || idOrOpenId === "") return null;
  const key = String(idOrOpenId);
  const byDoc = await firestore.collection(USERS).doc(key).get();
  if (byDoc.exists) return (byDoc.data()?.name as string | undefined) ?? null;
  const byOpen = await firestore.collection(USERS).where("openId", "==", key).limit(1).get();
  const hit = byOpen.docs[0];
  return hit ? ((hit.data()?.name as string | undefined) ?? null) : null;
}
