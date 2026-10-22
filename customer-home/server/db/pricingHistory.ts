import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { GlobalPricingRules, PriceTable } from "../../shared/pricing.js";
import { checkOutdatedLeads } from "./quoteOutdated.js";
import { invalidatePublicRead } from "./publicReadCache.js";
import { captureServerError } from "../_core/monitoring.js";
import { normalizePricingVersion } from "./pricingRulesRead.js";
import { stripUndefined } from "../../shared/stripUndefined.js";
import { txAuditLog } from "./txAudit.js";
import { ymdKst } from "../../shared/kst.js";

function isDue(effectiveFrom: string, currentDate: Date): boolean {
  if (/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)) {
    return effectiveFrom <= ymdKst(currentDate);
  }
  return new Date(effectiveFrom) <= currentDate;
}

export interface SavePricingRulesOptions {
  expectedVersion?: number;
  pendingRef?: FirebaseFirestore.DocumentReference;
  currentDate?: Date;
  actorEmail?: string | null;
}

export async function savePricingRulesHistory(
  rules: GlobalPricingRules,
  actor: string,
  note?: string,
  opts?: SavePricingRulesOptions
): Promise<number | null> {
  const auditDocId = firestore.collection("auditLogs").doc().id;

  const resultVersion = await firestore.runTransaction(async (tx) => {
    let targetRules = rules;
    let targetActor = actor;
    let targetNote = note;

    if (opts?.pendingRef) {
      const pendingSnap = await tx.get(opts.pendingRef);
      if (!pendingSnap.exists) {
        return null;
      }
      const pendingData = pendingSnap.data() as { rules?: GlobalPricingRules; effectiveFrom?: string; scheduledBy?: string } | undefined;
      if (!pendingData?.rules || !pendingData?.effectiveFrom) {
        return null;
      }
      const curDate = opts.currentDate ?? new Date();
      if (!isDue(pendingData.effectiveFrom, curDate)) {
        return null;
      }
      targetRules = pendingData.rules;
      targetActor = pendingData.scheduledBy || actor;
      targetNote = targetNote || `예약 적용 (${pendingData.effectiveFrom})`;
      tx.delete(opts.pendingRef);
    }

    const sysConfigRef = firestore.collection("systemConfigs").doc("pricing_rules");
    const curSnap = await tx.get(sysConfigRef);
    const currentVersion = curSnap.exists
      ? normalizePricingVersion(curSnap.data()?.version)
      : 1;

    if (opts?.expectedVersion !== undefined && opts.expectedVersion !== currentVersion) {
      throw new TRPCError({
        code: "CONFLICT",
        message: "다른 관리자가 먼저 가격 규칙을 저장했습니다. 새로고침 후 다시 저장하세요.",
      });
    }

    const newVersion = currentVersion + 1;
    const updatedRules: GlobalPricingRules = {
      ...targetRules,
      version: newVersion,
    };

    const now = new Date();
    const setPayload: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(updatedRules)) {
      if (val === undefined) {
        setPayload[key] = FieldValue.delete();
      } else {
        setPayload[key] = val;
      }
    }
    setPayload.updatedAt = Timestamp.fromDate(now);
    setPayload.updatedBy = targetActor;

    tx.set(sysConfigRef, setPayload, { merge: true });

    const historyRef = firestore.collection("pricing_rules_history").doc(String(newVersion));
    const strippedRules = stripUndefined(updatedRules);

    tx.create(historyRef, {
      version: newVersion,
      rules: strippedRules,
      actor: targetActor,
      note: targetNote || "전역 가격 규칙 갱신",
      createdAt: Timestamp.fromDate(now),
    });

    txAuditLog(tx, auditDocId, {
      action: "pricing_rules.update",
      actorId: targetActor,
      actorEmail: opts?.actorEmail ?? null,
      entityType: "pricing_rules",
      entityId: String(newVersion),
      afterJson: { version: newVersion, note: targetNote || "전역 가격 규칙 갱신" },
      createdAt: now,
    });

    return newVersion;
  });

  if (resultVersion === null) {
    return null;
  }

  try {
    await invalidatePublicRead("pricing");
  } catch (err) {
    captureServerError(err, { stage: "savePricingRulesHistory.invalidatePublicRead" });
  }

  await checkOutdatedLeads().catch(() => undefined);
  return resultVersion;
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
