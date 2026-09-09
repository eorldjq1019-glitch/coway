import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { sceneCategorySchema, type SceneCategory } from "../../shared/sceneCategoryTypes.js";

const COLLECTION = "sceneCategories";

/**
 * DB에 등록된 장면 카테고리 목록을 조회한다.
 */
export async function listSceneCategories(): Promise<SceneCategory[]> {
  const snapshot = await firestore.collection(COLLECTION).limit(100).get();
  const out: SceneCategory[] = [];
  for (const doc of snapshot.docs) {
    const data = doc.data() as Record<string, unknown>;
    const parsed = sceneCategorySchema.safeParse({
      slug: doc.id,
      label: data.label,
      order: data.order,
      active: data.active,
    });
    if (parsed.success) {
      out.push(parsed.data);
    }
  }
  return out.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
}

/**
 * 장면 카테고리를 등록하거나 갱신한다.
 */
export async function upsertSceneCategory(
  category: SceneCategory,
  updatedBy: string | null = null,
): Promise<void> {
  await firestore
    .collection(COLLECTION)
    .doc(category.slug)
    .set(
      {
        slug: category.slug,
        label: category.label,
        order: category.order,
        active: category.active,
        updatedBy: updatedBy ?? null,
        updatedAt: Timestamp.fromDate(new Date()),
      },
      { merge: true },
    );
}

/**
 * 장면 카테고리를 삭제한다.
 * 해당 슬러그의 앵커가 저장돼 있으면 하드 삭제하지 않고 active: false 로 유지한다.
 */
export async function deleteSceneCategory(slug: string): Promise<{ softDeleted: boolean }> {
  const housingIds = ["studio", "tworoom", "apt84"];
  const anchorRefs = housingIds.map((h) => firestore.collection("sceneAnchors").doc(`${h}-${slug}`));
  const snaps = await firestore.getAll(...anchorRefs);
  const hasAnchor = snaps.some((snap) => snap.exists);

  if (hasAnchor) {
    await firestore.collection(COLLECTION).doc(slug).set(
      {
        active: false,
        updatedAt: Timestamp.fromDate(new Date()),
      },
      { merge: true },
    );
    return { softDeleted: true };
  }

  await firestore.collection(COLLECTION).doc(slug).delete();
  return { softDeleted: false };
}
