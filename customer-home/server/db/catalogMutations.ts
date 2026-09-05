import { createRequire } from "node:module";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import type { InsertProduct } from "./catalogTypes.js";
import { invalidateCatalogCache } from "./catalogCache.js";

export { invalidateCatalogCache };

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
    createdAt: productData.createdAt ? Timestamp.fromDate(productData.createdAt) : Timestamp.fromDate(now),
  };
  await firestore.collection("products").doc(productId).set(productDocData, { merge: true });

  if (rentalPlans) {
    const existingPlans = await firestore.collection("productRentalPlans").where("productId", "==", productId).get();
    const batch = firestore.batch();
    existingPlans.docs.forEach((d) => batch.delete(d.ref));
    Object.entries(rentalPlans).forEach(([term, monthlyFee]) => {
      const ref = firestore.collection("productRentalPlans").doc();
      batch.set(ref, { id: ref.id, productId, term, monthlyFee, createdAt: FieldValue.serverTimestamp() });
    });
    await batch.commit();
  }

  if (positions) {
    const existingPos = await firestore.collection("productPositions").where("productId", "==", productId).get();
    const batch = firestore.batch();
    existingPos.docs.forEach((d) => batch.delete(d.ref));
    const bps: Array<"desktop" | "tablet" | "mobile"> = ["desktop", "tablet", "mobile"];
    bps.forEach((bp) => {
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
  await invalidateCatalogCache();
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

export interface AutoMatchResult {
  matched: Array<{ productId: string; productName: string; variantId: string; modelCode?: string; colorName?: string; imageKey: string; fullUrl: string }>;
  ambiguous: Array<{ productId: string; productName: string; variantId: string; modelCode?: string; candidates: string[] }>;
  unmatched: Array<{ productId: string; productName: string; variantId: string; modelCode?: string; reason: string }>;
}

export function computeAutoMatchCandidates(products: any[], manifestData: any): AutoMatchResult {
  const allImages: Array<{ modelCode: string; colorName: string; full: string; thumb: string; productName: string }> = [];
  for (const cat of Object.values(manifestData?.categories || {}) as any[]) {
    for (const p of cat.products || []) {
      for (const img of p.images || []) {
        allImages.push({ modelCode: img.modelCode || "", colorName: img.colorName || "", full: img.full, thumb: img.thumb, productName: p.name || "" });
      }
    }
  }

  const result: AutoMatchResult = { matched: [], ambiguous: [], unmatched: [] };
  const baseUrl = manifestData?.baseUrl || "";

  for (const prod of products) {
    const variants = prod.variants || [];
    for (const v of variants) {
      if (v.productImage && String(v.productImage).trim() !== "") continue;
      const vModel = (v.modelCode || v.model || prod.model || prod.manufacturerModelNumber || "").trim().toUpperCase();
      const vColor = (v.colorName || "").trim();
      const pName = (prod.name || "").trim();

      let candidateList = allImages;
      if (vModel) {
        candidateList = candidateList.filter((img) => img.modelCode.toUpperCase().includes(vModel) || vModel.includes(img.modelCode.toUpperCase()));
      } else if (pName) {
        candidateList = candidateList.filter((img) => img.productName.includes(pName) || pName.includes(img.productName));
      } else {
        candidateList = [];
      }

      if (vColor && candidateList.length > 1) {
        const colorFiltered = candidateList.filter((img) => img.colorName.includes(vColor) || vColor.includes(img.colorName));
        if (colorFiltered.length > 0) candidateList = colorFiltered;
      }

      if (candidateList.length === 1) {
        const c = candidateList[0];
        result.matched.push({
          productId: prod.id,
          productName: prod.name,
          variantId: v.id,
          modelCode: vModel,
          colorName: vColor,
          imageKey: c.full,
          fullUrl: baseUrl ? `${baseUrl.replace(/\/+$/, "")}/${c.full}` : `/manus-storage/${c.full}`,
        });
      } else if (candidateList.length > 1) {
        result.ambiguous.push({ productId: prod.id, productName: prod.name, variantId: v.id, modelCode: vModel, candidates: candidateList.map((c) => c.full) });
      } else {
        result.unmatched.push({ productId: prod.id, productName: prod.name, variantId: v.id, modelCode: vModel, reason: "no_manifest_match" });
      }
    }
  }
  return result;
}

export async function autoMatchProductImages(options?: { apply?: boolean; products?: any[]; manifestData?: any }): Promise<AutoMatchResult> {
  let products = options?.products;
  if (!products) {
    const snap = await firestore.collection("products").get();
    products = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  let manifestData = options?.manifestData;
  if (!manifestData) {
    const req = createRequire(import.meta.url);
    manifestData = req("../../shared/productImageManifest.json");
  }
  const result = computeAutoMatchCandidates(products, manifestData);

  if (options?.apply && result.matched.length > 0) {
    const matchedByProduct = new Map<string, Array<{ variantId: string; imageKey: string }>>();
    for (const m of result.matched) {
      const list = matchedByProduct.get(m.productId) || [];
      list.push({ variantId: m.variantId, imageKey: m.imageKey });
      matchedByProduct.set(m.productId, list);
    }
    const batch = firestore.batch();
    for (const [prodId, updates] of Array.from(matchedByProduct.entries())) {
      const prod = products.find((p: any) => p.id === prodId);
      if (!prod) continue;
      const variants = (prod.variants || []).map((v: any) => {
        const u = updates.find((item: { variantId: string; imageKey: string }) => item.variantId === v.id);
        return u ? { ...v, productImage: u.imageKey } : v;
      });
      const updatePayload: Record<string, unknown> = { variants, updatedAt: Timestamp.fromDate(new Date()) };
      if (!prod.image && variants[0]?.productImage) updatePayload.image = variants[0].productImage;
      batch.update(firestore.collection("products").doc(prodId), updatePayload);
    }
    await batch.commit();
    await invalidateCatalogCache();
  }
  return result;
}
