import { firestore } from "../_core/firestore.js";

function displayNameOf(
  data: Record<string, unknown> | undefined,
  fallbackId: string,
  nameOnly?: boolean
): string | null {
  const name = typeof data?.name === "string" && data.name.trim().length > 0 ? data.name : null;
  if (nameOnly) {
    return name;
  }
  return (
    (typeof data?.name === "string" && data.name) ||
    (typeof data?.email === "string" && data.email) ||
    fallbackId
  );
}

/**
 * 주어진 user ID 목록(문서 ID 또는 openId)을 바탕으로 사용자 표시 이름 Map을 생성합니다.
 * 1단계: 문서 ID 기준 getAll 조회
 * 2단계: 1단계에서 매핑되지 않은 ID에 대해 openId 'in' 쿼리로 30개씩 배치 조회
 */
export async function buildUserNameMap(
  ids: string[],
  options?: { nameOnly?: boolean }
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const uniqueIds = Array.from(new Set(ids.filter((id): id is string => typeof id === "string" && id.trim().length > 0)));
  if (uniqueIds.length === 0) return map;

  // 1단계: 문서 ID로 일괄 조회
  const refs = uniqueIds.map((uid) => firestore.collection("users").doc(uid));
  const userSnaps = await firestore.getAll(...refs);

  for (const us of userSnaps) {
    if (us.exists) {
      const data = us.data() as Record<string, unknown> | undefined;
      const displayName = displayNameOf(data, us.id, options?.nameOnly);
      if (displayName !== null) {
        map.set(us.id, displayName);
        if (typeof data?.openId === "string" && data.openId.length > 0) {
          map.set(data.openId, displayName);
        }
      }
    }
  }

  // 2단계: 1단계에서 찾지 못한 ID를 openId로 조회
  const missingIds = uniqueIds.filter((id) => map.has(id) === false);
  if (missingIds.length > 0) {
    for (let i = 0; i < missingIds.length; i += 30) {
      const chunk = missingIds.slice(i, i + 30);
      const snap = await firestore
        .collection("users")
        .where("openId", "in", chunk)
        .limit(30)
        .get();

      for (const doc of snap.docs) {
        const data = doc.data() as Record<string, unknown> | undefined;
        const displayName = displayNameOf(data, doc.id, options?.nameOnly);
        if (displayName !== null) {
          if (typeof data?.openId === "string" && data.openId.length > 0) {
            map.set(data.openId, displayName);
          }
          map.set(doc.id, displayName);
        }
      }
    }
  }

  return map;
}
