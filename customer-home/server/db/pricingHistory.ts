import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { GlobalPricingRules, PriceTable } from "../../shared/pricing.js";
import { checkOutdatedLeads } from "./quoteOutdated.js";
import { invalidatePublicRead } from "./publicReadCache.js";
import { captureServerError } from "../_core/monitoring.js";

export async function savePricingRulesHistory(
  rules: GlobalPricingRules,
  actor: string,
  note?: string
): Promise<number> {
  const currentVersion = rules.version || 1;
  const newVersion = currentVersion + 1;
  const updatedRules: GlobalPricingRules = {
    ...rules,
    version: newVersion,
  };

  const now = new Date();

  // 1. systemConfigs 저장
  await firestore.collection("systemConfigs").doc("pricing_rules").set(
    {
      ...updatedRules,
      updatedAt: Timestamp.fromDate(now),
      updatedBy: actor,
    },
    { merge: true }
  );

  try {
    await invalidatePublicRead("pricing");
  } catch (err) {
    captureServerError(err, { stage: "savePricingRulesHistory.invalidatePublicRead" });
  }

  // 2. pricing_rules_history WORM 버전 아카이빙
  await firestore
    .collection("pricing_rules_history")
    .doc(String(newVersion))
    .set({
      version: newVersion,
      rules: updatedRules,
      actor,
      note: note || "전역 가격 규칙 갱신",
      createdAt: Timestamp.fromDate(now),
    });

  // 3. 감사로그 WORM 기록
  await firestore.collection("auditLogs").add({
    action: "pricing_rules.update",
    actor,
    detail: `전역 가격 규칙 v${newVersion} 저장 (작성자: ${actor})`,
    timestamp: Timestamp.fromDate(now),
  });

  await checkOutdatedLeads().catch(() => undefined);
  return newVersion;
}

export async function saveProductPriceHistory(
  productId: string,
  priceTable: PriceTable,
  actor: string
): Promise<number> {
  const currentVersion = priceTable.version || 1;
  const newVersion = currentVersion + 1;
  const now = new Date();

  const updatedTable: PriceTable = {
    ...priceTable,
    version: newVersion,
    updatedAt: now.toISOString(),
    updatedBy: actor,
  };

  // products/{id}/priceHistory/{version}
  await firestore
    .collection("products")
    .doc(productId)
    .collection("priceHistory")
    .doc(String(newVersion))
    .set({
      version: newVersion,
      priceTable: updatedTable,
      actor,
      createdAt: Timestamp.fromDate(now),
    });

  // 감사로그 WORM 기록
  await firestore.collection("auditLogs").add({
    action: "product.price_table_update",
    actor,
    productId,
    detail: `제품 [${productId}] 가격표 v${newVersion} 저장`,
    timestamp: Timestamp.fromDate(now),
  });

  return newVersion;
}
