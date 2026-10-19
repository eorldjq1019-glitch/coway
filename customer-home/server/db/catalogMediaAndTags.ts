import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import type { CatalogTag, InsertCatalogTag, InsertMediaAsset, InsertSceneProductOrder, MediaAsset, SceneProductOrder } from "./catalogTypes.js";

function toDate(val: unknown): Date {
  if (!val) return new Date();
  if (val instanceof Date) return val;
  if (typeof (val as { toDate?: () => Date }).toDate === "function") return (val as { toDate: () => Date }).toDate();
  if (typeof val === "string" || typeof val === "number") return new Date(val);
  return new Date();
}

const mediaCache = new Map<string, { data: MediaAsset[]; cachedAt: number }>();
export function clearMediaCache(): void { mediaCache.clear(); }

export async function createMediaAsset(input: InsertMediaAsset): Promise<InsertMediaAsset> {
  const docRef = input.id
    ? firestore.collection("mediaAssets").doc(input.id)
    : firestore.collection("mediaAssets").doc();
  const data = {
    ...input,
    id: docRef.id,
    createdAt: input.createdAt ? Timestamp.fromDate(input.createdAt) : FieldValue.serverTimestamp(),
  };
  await docRef.set(data);
  clearMediaCache();
  return { ...input, id: docRef.id };
}

export async function listMediaAssets(entityId?: string): Promise<MediaAsset[]> {
  const cacheKey = entityId || "__all__", now = Date.now(), hit = mediaCache.get(cacheKey);
  if (hit && now - hit.cachedAt < 60_000) return hit.data;

  const coll = firestore.collection("mediaAssets");
  const q: any = entityId ? coll.where("entityId", "==", entityId) : coll;
  const snapshot = await (typeof q.limit === "function" ? q.limit(1000) : q).get();
  const result = snapshot.docs.map((doc: any) => {
    const data = doc.data();
    return {
      id: doc.id,
      assetType: data.assetType,
      entityId: data.entityId ?? "",
      fileKey: data.fileKey ?? "",
      url: data.url ?? "",
      fileName: data.fileName ?? "",
      mimeType: data.mimeType ?? "",
      byteSize: data.byteSize ?? 0,
      createdBy: data.createdBy ?? "",
      createdAt: toDate(data.createdAt),
    };
  });
  mediaCache.set(cacheKey, { data: result, cachedAt: now });
  return result;
}
listMediaAssets.clearCache = clearMediaCache;

export async function findMediaAssetByHash(sourceHash: string): Promise<MediaAsset | null> {
  const snap = await firestore
    .collection("mediaAssets")
    .where("sourceHash", "==", sourceHash)
    .limit(1)
    .get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  if (!doc) return null;
  const data = doc.data();
  if (data.assetType !== "product") return null;
  return {
    id: doc.id,
    assetType: data.assetType,
    entityId: data.entityId ?? "",
    fileKey: data.fileKey ?? "",
    url: data.url ?? "",
    fileName: data.fileName ?? "",
    mimeType: data.mimeType ?? "",
    byteSize: data.byteSize ?? 0,
    createdBy: data.createdBy ?? "",
    createdAt: toDate(data.createdAt),
    sourceHash: data.sourceHash,
  };
}

export async function upsertSceneProductOrders(
  input: InsertSceneProductOrder[]
): Promise<InsertSceneProductOrder[]> {
  if (!input.length) return [];
  const first = input[0];
  if (!first) return [];
  const snap = await firestore
    .collection("sceneProductOrders")
    .where("sceneId", "==", first.sceneId)
    .where("status", "==", first.status)
    .get();

  const batch = firestore.batch();
  snap.docs.forEach((doc) => batch.delete(doc.ref));
  input.forEach((item) => {
    const docRef = firestore.collection("sceneProductOrders").doc();
    batch.set(docRef, {
      ...item,
      id: docRef.id,
      updatedAt: item.updatedAt ? Timestamp.fromDate(item.updatedAt) : FieldValue.serverTimestamp(),
    });
  });
  await batch.commit();
  return input;
}

export async function getPublishedSceneProductOrders(sceneId?: string): Promise<SceneProductOrder[]> {
  try {
    const coll = firestore.collection("sceneProductOrders");
    const query = sceneId
      ? coll.where("status", "==", "published").where("sceneId", "==", sceneId)
      : coll.where("status", "==", "published");
    const snap = await query.get();
    const items: SceneProductOrder[] = snap.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        sceneId: data.sceneId ?? "",
        productId: data.productId ?? "",
        sortOrder: data.sortOrder ?? 0,
        status: data.status ?? "published",
        updatedBy: data.updatedBy ?? "",
        updatedAt: toDate(data.updatedAt),
      };
    });
    return items.sort((a, b) =>
      sceneId ? a.sortOrder - b.sortOrder : a.sceneId.localeCompare(b.sceneId) || a.sortOrder - b.sortOrder
    );
  } catch (err) {
    console.warn("[SceneOrders] Firestore fetch fallback:", err instanceof Error ? err.message : err);
    return [];
  }
}

export async function listCatalogTags(): Promise<CatalogTag[]> {
  const snap = await firestore.collection("catalogTags").get();
  const tags: CatalogTag[] = snap.docs.map((doc) => {
    const data = doc.data();
    return {
      id: doc.id,
      slug: data.slug ?? "",
      label: data.label ?? "",
      active: data.active ?? 1,
      createdBy: data.createdBy ?? "",
      createdAt: toDate(data.createdAt),
      updatedAt: toDate(data.updatedAt),
    };
  });
  return tags.sort((a, b) => a.label.localeCompare(b.label));
}

export async function getCatalogTagUsage(): Promise<{ slug: string; label: string; active: number }[]> {
  const tags = await listCatalogTags();
  return tags.map((t) => ({ slug: t.slug, label: t.label, active: t.active }));
}

export async function createCatalogTag(input: InsertCatalogTag): Promise<InsertCatalogTag> {
  const existing = await firestore
    .collection("catalogTags")
    .where("slug", "==", input.slug)
    .limit(1)
    .get();
  if (!existing.empty) {
    throw new Error(`이미 존재하는 태그 슬러그입니다: ${input.slug}`);
  }
  const docRef = input.id
    ? firestore.collection("catalogTags").doc(input.id)
    : firestore.collection("catalogTags").doc();
  const now = new Date();
  const data = {
    ...input,
    id: docRef.id,
    active: input.active ?? 1,
    createdAt: input.createdAt ? Timestamp.fromDate(input.createdAt) : Timestamp.fromDate(now),
    updatedAt: input.updatedAt ? Timestamp.fromDate(input.updatedAt) : Timestamp.fromDate(now),
  };
  await docRef.set(data);
  return { ...input, id: docRef.id };
}

export async function updateCatalogTag(
  id: string | number,
  input: Partial<InsertCatalogTag>
): Promise<void> {
  const docId = String(id);
  const patch: Record<string, unknown> = { ...input, updatedAt: Timestamp.now() };
  delete patch.id;
  await firestore.collection("catalogTags").doc(docId).set(patch, { merge: true });
}
