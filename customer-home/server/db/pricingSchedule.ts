import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { GlobalPricingRules, PriceTable } from "../../shared/pricing.js";
import { savePricingRulesHistory, saveProductPriceHistory } from "./pricingHistory.js";
import { checkOutdatedLeads } from "./quoteOutdated.js";

export interface ScheduledPriceTable {
  productId: string;
  priceTable: PriceTable;
  effectiveFrom: string; // ISO String or YYYY-MM-DD
  scheduledBy: string;
  createdAt: Date;
}

export interface ScheduledPricingRules {
  rules: GlobalPricingRules;
  effectiveFrom: string;
  scheduledBy: string;
  createdAt: Date;
}

export async function scheduleProductPricing(
  productId: string,
  priceTable: PriceTable,
  effectiveFrom: string,
  actor: string
): Promise<void> {
  const now = new Date();
  await firestore
    .collection("products")
    .doc(productId)
    .collection("pendingPricing")
    .doc("latest")
    .set({
      productId,
      priceTable,
      effectiveFrom,
      scheduledBy: actor,
      createdAt: Timestamp.fromDate(now),
    });

  await firestore.collection("auditLogs").add({
    action: "product.schedule_price",
    actor,
    productId,
    detail: `제품 [${productId}] 가격표 예약 설정 (적용일: ${effectiveFrom})`,
    timestamp: Timestamp.fromDate(now),
  });
}

export async function scheduleGlobalPricing(
  rules: GlobalPricingRules,
  effectiveFrom: string,
  actor: string
): Promise<void> {
  const now = new Date();
  await firestore
    .collection("systemConfigs")
    .doc("pending_pricing_rules")
    .set({
      rules,
      effectiveFrom,
      scheduledBy: actor,
      createdAt: Timestamp.fromDate(now),
    });

  await firestore.collection("auditLogs").add({
    action: "pricing_rules.schedule",
    actor,
    detail: `전역 가격 규칙 예약 설정 (적용일: ${effectiveFrom})`,
    timestamp: Timestamp.fromDate(now),
  });
}

export async function applyScheduledPricing(
  currentDate: Date = new Date()
): Promise<{ appliedRules: boolean; appliedTables: number }> {
  let appliedRules = false;
  let appliedTables = 0;

  // 1. 전역 가격 규칙 예약 확인 및 승격
  const rulesDoc = await firestore.collection("systemConfigs").doc("pending_pricing_rules").get();
  if (rulesDoc.exists) {
    const data = rulesDoc.data() as ScheduledPricingRules;
    const effectiveDate = new Date(data.effectiveFrom);
    if (effectiveDate <= currentDate) {
      await savePricingRulesHistory(data.rules, data.scheduledBy, `예약 적용 (${data.effectiveFrom})`);
      await firestore.collection("systemConfigs").doc("pending_pricing_rules").delete();
      appliedRules = true;
    }
  }

  // 2. 제품 가격표 예약 확인 및 승격
  if (typeof firestore.collectionGroup === "function") {
    const pendingSnap = await firestore.collectionGroup("pendingPricing").get();
    if (!pendingSnap.empty) {
      const batch = firestore.batch();
      for (const doc of pendingSnap.docs) {
        const pData = doc.data() as ScheduledPriceTable;
        if (new Date(pData.effectiveFrom) <= currentDate) {
          const productRef = doc.ref.parent.parent;
          if (!productRef) continue;
          const newVer = await saveProductPriceHistory(productRef.id, pData.priceTable, pData.scheduledBy);
          batch.set(productRef, { priceTable: { ...pData.priceTable, version: newVer } }, { merge: true });
          batch.delete(doc.ref);
          appliedTables++;
        }
      }
      if (appliedTables > 0) await batch.commit();
    }
  } else {
    const prodSnap = await firestore.collection("products").get();
    for (const prodDoc of prodSnap.docs) {
      const pDoc = await prodDoc.ref.collection("pendingPricing").doc("pricing").get();
      if (pDoc.exists) {
        const pData = pDoc.data() as ScheduledPriceTable;
        if (new Date(pData.effectiveFrom) <= currentDate) {
          const newVer = await saveProductPriceHistory(prodDoc.id, pData.priceTable, pData.scheduledBy);
          await prodDoc.ref.set({ priceTable: { ...pData.priceTable, version: newVer } }, { merge: true });
          await pDoc.ref.delete();
          appliedTables++;
        }
      }
    }
  }

  if (appliedRules || appliedTables > 0) {
    await checkOutdatedLeads();
  }

  return { appliedRules, appliedTables };
}
