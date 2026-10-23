import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import type { CatalogProductWithVersion, DbCatalogProduct, InsertProduct } from "./catalogTypes.js";
import { invalidateCatalogCache } from "./catalogCache.js";
import { priceFieldsChanged } from "./productPriceGuard.js";
import { txAuditLog } from "./txAudit.js";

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
  rentalPlans: Record<string, number> | undefined,
  positions: { desktop?: { left: number; top: number }; tablet?: { left: number; top: number }; mobile?: { left: number; top: number } } | undefined,
  actorRole: string,
  schedule?: { priceTable: any; actor: string; actorEmail?: string | null }
): Promise<{ version: number }> {
  if (rentalPlans) {
    const terms = Object.keys(rentalPlans);
    if (terms.length > 12 || terms.some((t) => !/^\d{1,2}년$/.test(t))) {
      throw new Error("INVALID_RENTAL_PLAN_TERM");
    }
  }
  const productId = productData.id;
  const now = new Date();
  const { expectedVersion, ...restData } = productData;
  const scheduleAuditDocId = schedule ? firestore.collection("auditLogs").doc().id : "";

  const newVersion = await firestore.runTransaction(async (tx) => {
    const docRef = firestore.collection("products").doc(productId);
    const snap = await tx.get(docRef);
    const plansSnap = rentalPlans
      ? await tx.get(firestore.collection("productRentalPlans").where("productId", "==", productId))
      : null;
    const posSnap = positions
      ? await tx.get(firestore.collection("productPositions").where("productId", "==", productId))
      : null;

    let nextVer = 1;
    if (snap.exists) {
      const curVer = (snap.data()?.version as number) ?? 0;
      if (expectedVersion !== undefined && curVer !== expectedVersion) throw new Error("CONFLICT_VERSION_MISMATCH");
      nextVer = curVer + 1;
    }

    const currentDoc = snap.exists ? (snap.data() as any) : null;
    const currentPlans: Record<string, number> = {};
    if (plansSnap) {
      plansSnap.docs.forEach((d) => {
        const dData = d.data();
        if (dData?.term && typeof dData.monthlyFee === "number") currentPlans[dData.term] = dData.monthlyFee;
      });
    }
    const isPrivileged = actorRole === "president" || actorRole === "super_admin" || actorRole === "system";
    const nextPricing = {
      monthlyFee: restData.monthlyFee,
      priceTable: schedule?.priceTable ?? restData.priceTable,
      promotions: restData.promotions,
      rentalPlans,
    };
    if (snap.exists && priceFieldsChanged(currentDoc, currentPlans, nextPricing) && !isPrivileged) {
      throw new TRPCError({ code: "FORBIDDEN", message: "가격(월 요금·가격표·약정별 요금·프로모션) 변경은 대표만 할 수 있습니다." });
    }

    const raw: Record<string, unknown> = {
      ...restData, id: productId, version: nextVer, updatedAt: Timestamp.fromDate(now),
      createdAt: restData.createdAt ? Timestamp.fromDate(restData.createdAt) : (snap.exists ? snap.data()?.createdAt : Timestamp.fromDate(now)),
    };
    if (schedule) delete raw.priceTable;
    tx.set(docRef, Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== undefined)), { merge: true });

    if (rentalPlans && plansSnap) {
      const targetPlanIds = new Set(Object.keys(rentalPlans).map((term) => `${productId}__${term}`));
      plansSnap.docs.forEach((d) => {
        if (!targetPlanIds.has(d.id)) tx.delete(d.ref);
      });
      Object.entries(rentalPlans).forEach(([term, monthlyFee]) => {
        const ref = firestore.collection("productRentalPlans").doc(`${productId}__${term}`);
        tx.set(ref, { id: ref.id, productId, term, monthlyFee, createdAt: FieldValue.serverTimestamp() });
      });
    }

    if (positions && posSnap) {
      const bps = ["desktop", "tablet", "mobile"] as const;
      const validBps = bps.filter((bp) => positions[bp] !== undefined);
      const targetPosIds = new Set(validBps.map((bp) => `${productId}__${bp}`));
      posSnap.docs.forEach((d) => {
        if (!targetPosIds.has(d.id)) tx.delete(d.ref);
      });
      validBps.forEach((bp) => {
        const pos = positions[bp]!;
        const ref = firestore.collection("productPositions").doc(`${productId}__${bp}`);
        const posDoc: Record<string, unknown> = {
          id: ref.id, productId, breakpoint: bp,
          leftPercent: String(pos.left), topPercent: String(pos.top), createdAt: FieldValue.serverTimestamp(),
        };
        const resolvedSceneId = restData.sceneId ?? (snap.exists ? snap.data()?.sceneId : undefined);
        if (resolvedSceneId) posDoc.sceneId = resolvedSceneId;
        tx.set(ref, posDoc);
      });
    }

    if (schedule && scheduleAuditDocId) {
      const pendingRef = firestore.collection("products").doc(productId).collection("pendingPricing").doc("latest");
      tx.set(pendingRef, {
        productId,
        priceTable: schedule.priceTable,
        effectiveFrom: schedule.priceTable.effectiveFrom,
        scheduledBy: schedule.actor,
        createdAt: Timestamp.fromDate(now),
      });
      txAuditLog(tx, scheduleAuditDocId, {
        actorId: schedule.actor,
        actorEmail: schedule.actorEmail ?? null,
        action: "product.schedule_price",
        entityType: "product",
        entityId: productId,
        afterJson: {
          productId,
          effectiveFrom: schedule.priceTable.effectiveFrom,
          scheduledBy: schedule.actor,
          priceTable: schedule.priceTable,
        },
      });
    }

    return nextVer;
  });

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
