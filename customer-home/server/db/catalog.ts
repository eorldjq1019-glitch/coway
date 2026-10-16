import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import type { CatalogProductWithVersion, DbCatalogProduct, InsertProduct } from "./catalogTypes.js";
import { invalidateCatalogCache } from "./catalogCache.js";

export type {
  MediaAssetType, InsertMediaAsset, MediaAsset, InsertMarkerClickEvent, MarkerClickEvent, SceneOrderStatus, InsertSceneProductOrder, SceneProductOrder, InsertCatalogTag, CatalogTag, InsertProduct, Product, InsertProductRentalPlan, ProductRentalPlan, ProductPricingMeta, ViewportBreakpoint, InsertProductPosition, ProductPosition, ProductI18nMap, DbCatalogProduct, CatalogProductWithVersion,
} from "./catalogTypes.js";

export * from "./catalogStats.js";
export * from "./catalogMediaAndTags.js";
export * from "./catalogErrors.js";
export { invalidateCatalogCache, CATALOG_CACHE_KEY, CATALOG_STALE_KEY, getStaleCatalogProducts } from "./catalogCache.js";

export {
  mapDocToCatalogProduct,
  loadCatalogFromFirestore,
  fetchCatalogProducts,
  _resetCatalogInFlightForTests,
  getPublishedProducts,
  listAllAdminProducts,
} from "./catalogLoad.js";

export async function reorderProducts(items: Array<{ id: string; sortOrder: number }>): Promise<void> {
  await firestore.runTransaction(async (tx) => {
    const refs = items.map((it) => firestore.collection("products").doc(it.id));
    const snaps = await Promise.all(refs.map((r) => tx.get(r)));
    const now = Timestamp.fromDate(new Date());
    items.forEach((it, i) => { if (snaps[i].exists) tx.update(refs[i], { sortOrder: it.sortOrder, updatedAt: now }); });
  });
  await invalidateCatalogCache();
}

export async function upsertProductCatalogItem(
  productData: InsertProduct & { expectedVersion?: number },
  rentalPlans?: Record<string, number>,
  positions?: { desktop?: { left: number; top: number }; tablet?: { left: number; top: number }; mobile?: { left: number; top: number } }
): Promise<{ version: number }> {
  const productId = productData.id;
  const now = new Date();
  const { expectedVersion, ...restData } = productData;

  const newVersion = await firestore.runTransaction(async (tx) => {
    const docRef = firestore.collection("products").doc(productId);
    const snap = await tx.get(docRef);
    let nextVer = 1;
    if (snap.exists) {
      const curVer = (snap.data()?.version as number) ?? 0;
      if (expectedVersion !== undefined && curVer !== expectedVersion) throw new Error("CONFLICT_VERSION_MISMATCH");
      nextVer = curVer + 1;
    }
    const raw: Record<string, unknown> = {
      ...restData, id: productId, version: nextVer, updatedAt: Timestamp.fromDate(now),
      createdAt: restData.createdAt ? Timestamp.fromDate(restData.createdAt) : (snap.exists ? snap.data()?.createdAt : Timestamp.fromDate(now)),
    };
    tx.set(docRef, Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== undefined)), { merge: true });
    return nextVer;
  });

  if (rentalPlans) {
    const existing = await firestore.collection("productRentalPlans").where("productId", "==", productId).get();
    const batch = firestore.batch();
    existing.docs.forEach((d) => batch.delete(d.ref));
    Object.entries(rentalPlans).forEach(([term, monthlyFee]) => {
      const ref = firestore.collection("productRentalPlans").doc();
      batch.set(ref, { id: ref.id, productId, term, monthlyFee, createdAt: FieldValue.serverTimestamp() });
    });
    await batch.commit();
  }

  if (positions) {
    const existing = await firestore.collection("productPositions").where("productId", "==", productId).get();
    const batch = firestore.batch();
    existing.docs.forEach((d) => batch.delete(d.ref));
    (["desktop", "tablet", "mobile"] as const).forEach((bp) => {
      const pos = positions[bp];
      if (pos) {
        const ref = firestore.collection("productPositions").doc();
        batch.set(ref, { id: ref.id, productId, sceneId: restData.sceneId, breakpoint: bp, leftPercent: String(pos.left), topPercent: String(pos.top), createdAt: FieldValue.serverTimestamp() });
      }
    });
    await batch.commit();
  }
  await invalidateCatalogCache();
  return { version: newVersion };
}

export async function deleteProductCatalogItem(productId: string): Promise<void> {
  const [plansSnap, posSnap] = await Promise.all([
    firestore.collection("productRentalPlans").where("productId", "==", productId).get(),
    firestore.collection("productPositions").where("productId", "==", productId).get(),
  ]);
  const batch = firestore.batch();
  batch.delete(firestore.collection("products").doc(productId));
  plansSnap.docs.forEach((d) => batch.delete(d.ref));
  posSnap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
  await invalidateCatalogCache();
}
