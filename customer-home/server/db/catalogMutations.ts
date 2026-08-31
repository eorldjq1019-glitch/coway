import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import type { InsertProduct } from "./catalogTypes.js";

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
