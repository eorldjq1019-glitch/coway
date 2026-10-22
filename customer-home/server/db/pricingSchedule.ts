import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { GlobalPricingRules, PriceTable } from "../../shared/pricing.js";
import { savePricingRulesHistory, saveProductPriceHistory } from "./pricingHistory.js";
import { checkOutdatedLeads } from "./quoteOutdated.js";
import { ymdKst } from "../../shared/kst.js";
import { invalidateCatalogCache } from "./catalogCache.js";
import { captureServerError } from "../_core/monitoring.js";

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

function isDue(effectiveFrom: string, currentDate: Date): boolean {
  if (/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)) {
    return effectiveFrom <= ymdKst(currentDate);
  }
  return new Date(effectiveFrom) <= currentDate;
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

  try {
    // 1. 전역 가격 규칙 예약 확인 및 승격
    const rulesDoc = await firestore.collection("systemConfigs").doc("pending_pricing_rules").get();
    if (rulesDoc.exists) {
      const data = rulesDoc.data() as ScheduledPricingRules;
      if (isDue(data.effectiveFrom, currentDate)) {
        await savePricingRulesHistory(data.rules, data.scheduledBy, `예약 적용 (${data.effectiveFrom})`);
        await firestore.collection("systemConfigs").doc("pending_pricing_rules").delete();
        appliedRules = true;
      }
    }

    // 2. 제품 가격표 예약 확인 및 승격
    if (typeof firestore.collectionGroup === "function") {
      const pendingSnap = await firestore.collectionGroup("pendingPricing").get();
      if (!pendingSnap.empty) {
        let currentBatch = firestore.batch();
        let currentBatchOps = 0;
        let uncommittedApplied = 0;

        for (const doc of pendingSnap.docs) {
          const pData = doc.data() as ScheduledPriceTable;
          if (!isDue(pData.effectiveFrom, currentDate)) continue;

          const productRef = doc.ref.parent?.parent;
          if (!productRef) continue;

          const prodDoc = await productRef.get();
          if (!prodDoc?.exists) {
            captureServerError(new Error(`Scheduled pricing target product not found: ${productRef.id}`), {
              stage: "applyScheduledPricing.missingProduct",
              productId: productRef.id,
            });
            if (currentBatchOps + 1 > 450) {
              await currentBatch.commit();
              appliedTables += uncommittedApplied;
              uncommittedApplied = 0;
              currentBatch = firestore.batch();
              currentBatchOps = 0;
            }
            currentBatch.delete(doc.ref);
            currentBatchOps += 1;
            continue;
          }

          if (currentBatchOps + 2 > 450) {
            await currentBatch.commit();
            appliedTables += uncommittedApplied;
            uncommittedApplied = 0;
            currentBatch = firestore.batch();
            currentBatchOps = 0;
          }

          const currentVersion = (prodDoc.data()?.priceTable?.version as number | undefined) ?? 1;
          const newVer = await saveProductPriceHistory(productRef.id, { ...pData.priceTable, version: currentVersion }, pData.scheduledBy);
          currentBatch.update(productRef, { priceTable: { ...pData.priceTable, version: newVer }, version: FieldValue.increment(1) });
          currentBatch.delete(doc.ref);
          currentBatchOps += 2;
          uncommittedApplied += 1;
        }

        if (currentBatchOps > 0) {
          await currentBatch.commit();
          appliedTables += uncommittedApplied;
          uncommittedApplied = 0;
        }
      }
    } else {
      const prodSnap = await firestore.collection("products").get();
      for (const prodDoc of prodSnap.docs) {
        let pDoc = await prodDoc.ref.collection("pendingPricing").doc("latest").get();
        if (!pDoc.exists) {
          pDoc = await prodDoc.ref.collection("pendingPricing").doc("pricing").get();
        }
        if (pDoc.exists) {
          const pData = pDoc.data() as ScheduledPriceTable;
          if (isDue(pData.effectiveFrom, currentDate)) {
            const currentVersion = (prodDoc.data()?.priceTable?.version as number | undefined) ?? 1;
            const newVer = await saveProductPriceHistory(prodDoc.id, { ...pData.priceTable, version: currentVersion }, pData.scheduledBy);
            await prodDoc.ref.update({ priceTable: { ...pData.priceTable, version: newVer }, version: FieldValue.increment(1) });
            await pDoc.ref.delete();
            appliedTables++;
          }
        }
      }
    }
  } finally {
    if (appliedRules || appliedTables > 0) {
      try {
        await invalidateCatalogCache();
      } catch (err) {
        captureServerError(err, { stage: "pricingSchedule.invalidateCatalogCache" });
      }
      try {
        await checkOutdatedLeads();
      } catch (err) {
        captureServerError(err, { stage: "pricingSchedule.checkOutdatedLeads" });
      }
    }
  }

  return { appliedRules, appliedTables };
}
