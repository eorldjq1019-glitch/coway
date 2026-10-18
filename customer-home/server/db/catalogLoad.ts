import { firestore } from "../_core/firestore.js";
import type { CatalogProductWithVersion, DbCatalogProduct } from "./catalogTypes.js";
import { CatalogUnavailableError } from "./catalogErrors.js";
import { resolveCategoryAlias } from "../../shared/categoryLabels.js";
import {
  getCachedCatalogProducts,
  setCachedCatalogProducts,
  getStaleCatalogProducts,
  setMemoryCatalogCache,
  getMemoryCatalogCache,
  getCatalogGeneration,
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
  id: string,
  p: Record<string, any>,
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
    ...(Array.isArray(p.detailImages) ? { detailImages: p.detailImages } : {}),
    ...(Array.isArray(p.detailImagesMobile) ? { detailImagesMobile: p.detailImagesMobile } : {}),
    ...(Array.isArray(p.specsTable) ? { specsTable: p.specsTable } : {}),
    ...(p.sceneImages && typeof p.sceneImages === "object" ? { sceneImages: p.sceneImages } : {}), ...(p.dimensions && typeof p.dimensions === "object" ? { dimensions: p.dimensions } : {}),
    ...(p.i18n && typeof p.i18n === "object" ? { i18n: p.i18n } : {}),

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

export async function fetchCatalogProducts(filterVisible: boolean): Promise<CatalogProductWithVersion[]> {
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
