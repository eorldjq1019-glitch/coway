import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { sceneAnchorSchema, type SceneAnchor } from "../../shared/sceneAnchorTypes.js";

const COLLECTION = "sceneAnchors";

export interface StoredSceneAnchor extends SceneAnchor {
  key: string;
  updatedBy: string | null;
  updatedAt: string | null;
}

/**
 * 저장된 앵커를 전부 읽는다.
 * 값이 없으면 빈 목록을 돌려주고, 화면은 코드 상수를 폴백으로 쓴다.
 */
export async function listSceneAnchors(): Promise<StoredSceneAnchor[]> {
  const snapshot = await firestore.collection(COLLECTION).limit(300).get();
  const out: StoredSceneAnchor[] = [];
  for (const doc of snapshot.docs) {
    const data = doc.data() as Record<string, unknown>;
    const parsed = sceneAnchorSchema.safeParse({
      bottomY: data.bottomY,
      centerX: data.centerX,
      widthPct: data.widthPct,
    });
    // 저장된 값이 범위를 벗어났으면 조용히 건너뛴다. 깨진 값 하나가 화면 전체를 망치지 않게.
    if (!parsed.success) continue;
    const updatedAt = data.updatedAt;
    out.push({
      key: doc.id,
      ...parsed.data,
      updatedBy: typeof data.updatedBy === "string" ? data.updatedBy : null,
      updatedAt: updatedAt instanceof Timestamp ? updatedAt.toDate().toISOString() : null,
    });
  }
  return out;
}

export async function saveSceneAnchor(key: string, anchor: SceneAnchor, updatedBy: string | null): Promise<void> {
  await firestore
    .collection(COLLECTION)
    .doc(key)
    .set(
      {
        bottomY: anchor.bottomY,
        centerX: anchor.centerX,
        widthPct: anchor.widthPct,
        updatedBy: updatedBy ?? null,
        updatedAt: Timestamp.fromDate(new Date()),
      },
      { merge: true },
    );
}
