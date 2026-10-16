import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import type { CatalogProductWithVersion, DbCatalogProduct, InsertProduct } from "./catalogTypes.js";
import { CatalogUnavailableError } from "./catalogErrors.js";
import { resolveCategoryAlias } from "../../shared/categoryLabels.js";

export type {
  MediaAssetType, InsertMediaAsset, MediaAsset, InsertMarkerClickEvent, MarkerClickEvent, SceneOrderStatus, InsertSceneProductOrder, SceneProductOrder, InsertCatalogTag, CatalogTag, InsertProduct, Product, InsertProductRentalPlan, ProductRentalPlan, ProductPricingMeta, ViewportBreakpoint, InsertProductPosition, ProductPosition, ProductI18nMap, DbCatalogProduct, CatalogProductWithVersion,
} from "./catalogTypes.js";

export * from "./catalogStats.js";
export * from "./catalogMediaAndTags.js";
export * from "./catalogErrors.js";
export { invalidateCatalogCache, CATALOG_CACHE_KEY, CATALOG_STALE_KEY, getStaleCatalogProducts } from "./catalogCache.js";
import {
  getCachedCatalogProducts, setCachedCatalogProducts, invalidateCatalogCache,
  getStaleCatalogProducts, setMemoryCatalogCache, getMemoryCatalogCache, getCatalogGeneration,
} from "./catalogCache.js";
import { withLoadLock } from "./loadLock.js";
import { normalizeProductImage } from "./productImageFallback.server.js";
import { buildCatalogMaps } from "./catalogMaps.js";
import { isFirestoreOutageError, tripFirestoreBreaker } from "./firestoreBreaker.js";

function processProducts(list: CatalogProductWithVersion[], filterVisible: boolean): CatalogProductWithVersion[] {
  const filtered = filterVisible ? list.filter((p) => p.visible) : list;
  return filtered.map(normalizeProductImage).sort((a, b) => a.sortOrder - b.sortOrder);
}

export function mapDocToCatalogProduct(
  id: string, p: Record<string, any>,
  plansByProduct: Map<string, Record<string, number>>,
  positionsByProduct: Map<string, DbCatalogProduct["positions"]>
): CatalogProductWithVersion {
  const fee = p.monthlyFee === null ? (null as unknown as number) : (p.monthlyFee !== undefined ? Number(p.monthlyFee) : 0);
  const plans = plansByProduct.get(id) ?? (fee === null ? {} : { "3년": fee, "5년": fee, "7년": fee, "9년": fee });
  const positions = positionsByProduct.get(id) ?? { desktop: { left: 50, top: 50 }, tablet: { left: 50, top: 50 }, mobile: { left: 50, top: 50 } };
  const rawSpecs = p.specsJson ?? p.specs;
  const specs: [string, string] = Array.isArray(rawSpecs) && rawSpecs.length >= 2 ? [String(rawSpecs[0]), String(rawSpecs[1])] : ["", ""];
  const rawTags = p.tagsJson ?? p.tags;
  const tags = Array.isArray(rawTags) ? rawTags.map(String) : [];

  return {
    id, sceneId: p.sceneId ?? "", name: p.name ?? "", category: resolveCategoryAlias(p.category) || "",
    model: p.model ?? "", manufacturerModelNumber: p.manufacturerModelNumber ?? undefined,
    powerConsumption: p.powerConsumption ?? undefined, powerValue: p.powerValue ?? undefined,
    powerUnit: p.powerUnit ?? undefined, installationConditions: p.installationConditions ?? undefined,
    badge: p.badge ?? undefined, image: p.image ?? "", specs, description: p.description ?? undefined,
    monthlyFee: fee, rentalPlans: plans, placementLabel: p.placementLabel ?? undefined,
    size: p.size ?? "clamp(130px, 17vw, 260px)", sizeScale: typeof p.sizeScale === "number" ? p.sizeScale : undefined,
    tags, visible: p.visible === 1 || p.visible === true,
    sortOrder: p.sortOrder ?? 0, positions, version: (p.version as number) ?? 0,
    variants: p.variants || [], source: p.source,
    ...(p.priceTable && typeof p.priceTable === "object" ? { priceTable: p.priceTable } : {}), ...(Array.isArray(p.promotions) ? { promotions: p.promotions } : {}),
    ...(Array.isArray(p.detailImages) ? { detailImages: p.detailImages } : {}), ...(Array.isArray(p.specsTable) ? { specsTable: p.specsTable } : {}),
    ...(p.sceneImages && typeof p.sceneImages === "object" ? { sceneImages: p.sceneImages } : {}), ...(p.dimensions && typeof p.dimensions === "object" ? { dimensions: p.dimensions } : {}),
  } as CatalogProductWithVersion;
}

let inFlightCatalog: Promise<CatalogProductWithVersion[]> | null = null;
let inFlightStartedAt = 0, inFlightGen = 0;
export function _resetCatalogInFlightForTests(): void { inFlightCatalog = null; inFlightStartedAt = 0; inFlightGen = 0; }

export async function loadCatalogFromFirestore(): Promise<CatalogProductWithVersion[]> {
  const [productSnap, planSnap, posSnap] = await Promise.all([
    firestore.collection("products").get(),
    firestore.collection("productRentalPlans").get(),
    firestore.collection("productPositions").get(),
  ]);
  const { plansByProduct, positionsByProduct } = buildCatalogMaps(planSnap, posSnap);
  return productSnap.docs.map((doc) =>
    mapDocToCatalogProduct(doc.id, doc.data(), plansByProduct, positionsByProduct)
  );
}

async function fetchCatalogProducts(filterVisible: boolean): Promise<CatalogProductWithVersion[]> {
  const mem = getMemoryCatalogCache();
  if (mem) return processProducts(mem, filterVisible);

  const now = Date.now();
  if (inFlightCatalog && now - inFlightStartedAt > 20_000) {
    inFlightCatalog = null;
  }

  if (!inFlightCatalog) {
    inFlightStartedAt = now;
    inFlightGen = getCatalogGeneration();
    const currentGen = inFlightGen;
    inFlightCatalog = (async () => {
      const cached = await getCachedCatalogProducts();
      if (cached) return cached;

      const loader = async () => {
        const list = await loadCatalogFromFirestore();
        if (getCatalogGeneration() === currentGen) {
          await setCachedCatalogProducts(list);
        }
        return list;
      };
      return withLoadLock("catalog", loader, getStaleCatalogProducts, {
        shouldCache: () => getCatalogGeneration() === currentGen,
      });
    })().finally(() => { inFlightCatalog = null; });
  }

  const startGen = inFlightGen;
  try {
    const list = await inFlightCatalog;
    if (getCatalogGeneration() === startGen) setMemoryCatalogCache(list);
    return processProducts(list, filterVisible);
  } catch (err) {
    if (isFirestoreOutageError(err)) await tripFirestoreBreaker();
    const stale = await getStaleCatalogProducts();
    if (stale && stale.length > 0) return processProducts(stale, filterVisible);
    if (err instanceof CatalogUnavailableError) throw err;
    throw new CatalogUnavailableError(err instanceof Error ? err.message : String(err));
  }
}

export async function getPublishedProducts(): Promise<CatalogProductWithVersion[]> { return fetchCatalogProducts(true); }
export async function listAllAdminProducts(): Promise<CatalogProductWithVersion[]> { return fetchCatalogProducts(false); }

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
