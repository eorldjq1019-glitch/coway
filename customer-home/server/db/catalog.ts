import { FieldValue, QuerySnapshot, Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import type { DbCatalogProduct, InsertProduct } from "./catalogTypes.js";

export * from "./catalogTypes.js";
export * from "./catalogStats.js";
export * from "./catalogMediaAndTags.js";

function buildCatalogMaps(planSnap: QuerySnapshot, posSnap: QuerySnapshot) {
  const plansByProduct = new Map<string, Record<string, number>>();
  planSnap.docs.forEach((doc) => {
    const row = doc.data();
    if (!row.productId) return;
    const existing = plansByProduct.get(row.productId) ?? {};
    existing[row.term] = row.monthlyFee;
    plansByProduct.set(row.productId, existing);
  });

  const positionsByProduct = new Map<string, DbCatalogProduct["positions"]>();
  posSnap.docs.forEach((doc) => {
    const row = doc.data();
    if (!row.productId) return;
    const existing = positionsByProduct.get(row.productId) ?? {
      desktop: { left: 50, top: 50 },
      tablet: { left: 50, top: 50 },
      mobile: { left: 50, top: 50 },
    };
    const bp = row.breakpoint as "desktop" | "tablet" | "mobile";
    if (bp === "desktop" || bp === "tablet" || bp === "mobile") {
      existing[bp] = {
        left: parseFloat(row.leftPercent) || 50,
        top: parseFloat(row.topPercent) || 50,
      };
    }
    positionsByProduct.set(row.productId, existing);
  });

  return { plansByProduct, positionsByProduct };
}

function mapDocToCatalogProduct(
  id: string,
  p: Record<string, any>,
  plansByProduct: Map<string, Record<string, number>>,
  positionsByProduct: Map<string, DbCatalogProduct["positions"]>
): DbCatalogProduct {
  const plans = plansByProduct.get(id) ?? {
    "3년": p.monthlyFee ?? 0,
    "5년": p.monthlyFee ?? 0,
    "7년": p.monthlyFee ?? 0,
    "9년": p.monthlyFee ?? 0,
  };
  const positions = positionsByProduct.get(id) ?? {
    desktop: { left: 50, top: 50 },
    tablet: { left: 50, top: 50 },
    mobile: { left: 50, top: 50 },
  };
  const rawSpecs = p.specsJson ?? p.specs;
  const specs: [string, string] =
    Array.isArray(rawSpecs) && rawSpecs.length >= 2
      ? [String(rawSpecs[0]), String(rawSpecs[1])]
      : ["", ""];
  const rawTags = p.tagsJson ?? p.tags;
  const tags = Array.isArray(rawTags) ? rawTags.map(String) : [];

  return {
    id,
    sceneId: p.sceneId ?? "",
    name: p.name ?? "",
    category: p.category ?? "",
    model: p.model ?? "",
    manufacturerModelNumber: p.manufacturerModelNumber ?? undefined,
    powerConsumption: p.powerConsumption ?? undefined,
    powerValue: p.powerValue ?? undefined,
    powerUnit: p.powerUnit ?? undefined,
    installationConditions: p.installationConditions ?? undefined,
    badge: p.badge ?? undefined,
    image: p.image ?? "",
    specs,
    description: p.description ?? undefined,
    monthlyFee: p.monthlyFee ?? 0,
    rentalPlans: plans,
    placementLabel: p.placementLabel ?? undefined,
    size: p.size ?? "clamp(130px, 17vw, 260px)",
    tags,
    visible: p.visible === 1 || p.visible === true,
    sortOrder: p.sortOrder ?? 0,
    positions,
  };
}

import { DEFAULT_FALLBACK_PRODUCTS } from "./catalogFallback.js";

export async function getPublishedProducts(): Promise<DbCatalogProduct[]> {
  try {
    const [productSnap, planSnap, posSnap] = await Promise.all([
      firestore.collection("products").get(),
      firestore.collection("productRentalPlans").get(),
      firestore.collection("productPositions").get(),
    ]);
    const { plansByProduct, positionsByProduct } = buildCatalogMaps(planSnap, posSnap);
    const list = productSnap.docs
      .map((doc) => mapDocToCatalogProduct(doc.id, doc.data(), plansByProduct, positionsByProduct))
      .filter((p) => p.visible)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    if (list.length > 0) return list;
  } catch (err) {
    console.warn("[Catalog] Firestore published fetch failed, using default fallback:", err instanceof Error ? err.message : err);
  }
  return DEFAULT_FALLBACK_PRODUCTS;
}

export async function listAllAdminProducts(): Promise<DbCatalogProduct[]> {
  try {
    const [productSnap, planSnap, posSnap] = await Promise.all([
      firestore.collection("products").get(),
      firestore.collection("productRentalPlans").get(),
      firestore.collection("productPositions").get(),
    ]);
    const { plansByProduct, positionsByProduct } = buildCatalogMaps(planSnap, posSnap);
    const list = productSnap.docs
      .map((doc) => mapDocToCatalogProduct(doc.id, doc.data(), plansByProduct, positionsByProduct))
      .sort((a, b) => a.sortOrder - b.sortOrder);

    if (list.length > 0) return list;
  } catch (err) {
    console.warn("[Catalog] Firestore admin list fetch failed, using default fallback:", err instanceof Error ? err.message : err);
  }
  return DEFAULT_FALLBACK_PRODUCTS;
}

export async function upsertProductCatalogItem(
  productData: InsertProduct,
  rentalPlans?: Record<string, number>,
  positions?: {
    desktop?: { left: number; top: number };
    tablet?: { left: number; top: number };
    mobile?: { left: number; top: number };
  }
): Promise<void> {
  const productId = productData.id;
  const now = new Date();
  const productDocData: Record<string, unknown> = {
    ...productData,
    id: productId,
    updatedAt: Timestamp.fromDate(now),
    createdAt: productData.createdAt
      ? Timestamp.fromDate(productData.createdAt)
      : Timestamp.fromDate(now),
  };
  await firestore.collection("products").doc(productId).set(productDocData, { merge: true });

  if (rentalPlans) {
    const existingPlans = await firestore
      .collection("productRentalPlans")
      .where("productId", "==", productId)
      .get();
    const batch = firestore.batch();
    existingPlans.docs.forEach((d) => batch.delete(d.ref));
    Object.entries(rentalPlans).forEach(([term, monthlyFee]) => {
      const ref = firestore.collection("productRentalPlans").doc();
      batch.set(ref, {
        id: ref.id,
        productId,
        term,
        monthlyFee,
        createdAt: FieldValue.serverTimestamp(),
      });
    });
    await batch.commit();
  }

  if (positions) {
    const existingPositions = await firestore
      .collection("productPositions")
      .where("productId", "==", productId)
      .get();
    const batch = firestore.batch();
    existingPositions.docs.forEach((d) => batch.delete(d.ref));
    const breakpoints: Array<"desktop" | "tablet" | "mobile"> = ["desktop", "tablet", "mobile"];
    breakpoints.forEach((bp) => {
      const pos = positions[bp];
      if (pos) {
        const ref = firestore.collection("productPositions").doc();
        batch.set(ref, {
          id: ref.id,
          productId,
          sceneId: productData.sceneId,
          breakpoint: bp,
          leftPercent: String(pos.left),
          topPercent: String(pos.top),
          createdAt: FieldValue.serverTimestamp(),
        });
      }
    });
    await batch.commit();
  }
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
}
