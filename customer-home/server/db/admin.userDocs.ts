import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { getUserByOpenId, createAuditLog } from "../db.js";
import { clearCache } from "./admin.users.js";
import { assertMergeAllowed } from "../_core/adminMergeGuard.js";

export async function removeDuplicateUserDoc(openId: string, dropDocId: string): Promise<{ keptDocIds: string[] }> {
  const usersRef = firestore.collection("users");
  const result = await firestore.runTransaction(async (tx) => {
    const qSnap = await tx.get(usersRef.where("openId", "==", openId));
    const byIdSnap = await tx.get(usersRef.doc(openId));

    const docMap = new Map<string, FirebaseFirestore.DocumentReference>();
    for (const doc of qSnap.docs) {
      docMap.set(doc.id, doc.ref);
    }
    if (byIdSnap.exists) {
      docMap.set(byIdSnap.id, byIdSnap.ref);
    }

    const allDocIds = Array.from(docMap.keys());
    if (allDocIds.length < 2) {
      throw new Error("정리할 중복 문서가 없습니다(문서가 2개 미만).");
    }
    if (!docMap.has(dropDocId)) {
      throw new Error("삭제할 문서가 해당 계정의 중복 문서 목록에 존재하지 않습니다.");
    }
    if (dropDocId === openId) {
      throw new Error("로그인 ID와 일치하는 기준 문서는 삭제할 수 없습니다.");
    }

    const keptDocIds = allDocIds.filter((id) => id !== dropDocId);
    if (keptDocIds.length === 0) {
      throw new Error("중복 문서를 삭제한 후 남는 문서가 최소 1개 이상이어야 합니다.");
    }

    tx.delete(usersRef.doc(dropDocId));
    return { keptDocIds };
  });

  clearCache();
  return result;
}

export async function handleSameAccountDedupe(
  input: { keepOpenId: string; dropOpenId: string; dropDocId?: string },
  ctx: any
): Promise<{ success: true }> {
  if (!input.dropDocId) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "동일한 계정은 병합할 수 없습니다." });
  }
  const user = await getUserByOpenId(input.keepOpenId);
  assertMergeAllowed(ctx.user, user, user);

  let result: { keptDocIds: string[] };
  try {
    result = await removeDuplicateUserDoc(input.keepOpenId, input.dropDocId);
  } catch (e: any) {
    throw new TRPCError({ code: "BAD_REQUEST", message: e?.message || "중복 문서 삭제에 실패했습니다." });
  }

  await createAuditLog({
    actorId: ctx.user.openId,
    actorEmail: ctx.user.email ?? null,
    action: "user.doc_dedupe",
    entityType: "user",
    entityId: input.keepOpenId,
    beforeJson: { dropDocId: input.dropDocId },
    afterJson: { keptDocIds: result.keptDocIds },
  });

  return { success: true };
}
