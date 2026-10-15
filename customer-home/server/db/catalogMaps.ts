import type { QuerySnapshot } from "firebase-admin/firestore";
import type { DbCatalogProduct } from "./catalogTypes.js";

export function buildCatalogMaps(planSnap: QuerySnapshot, posSnap: QuerySnapshot) {
  const plansByProduct = new Map<string, Record<string, number>>();
  planSnap.docs.forEach((doc) => {
    const row = doc.data();
    if (row.productId) plansByProduct.set(row.productId, { ...(plansByProduct.get(row.productId) ?? {}), [row.term]: row.monthlyFee });
  });

  const positionsByProduct = new Map<string, DbCatalogProduct["positions"]>();
  posSnap.docs.forEach((doc) => {
    const row = doc.data();
    if (!row.productId) return;
    const existing = positionsByProduct.get(row.productId) ?? { desktop: { left: 50, top: 50 }, tablet: { left: 50, top: 50 }, mobile: { left: 50, top: 50 } };
    const bp = row.breakpoint as "desktop" | "tablet" | "mobile";
    if (bp === "desktop" || bp === "tablet" || bp === "mobile") existing[bp] = { left: parseFloat(row.leftPercent) || 50, top: parseFloat(row.topPercent) || 50 };
    positionsByProduct.set(row.productId, existing);
  });
  return { plansByProduct, positionsByProduct };
}
