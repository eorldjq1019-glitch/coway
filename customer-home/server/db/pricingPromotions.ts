import { firestore } from "../_core/firestore.js";
import { invalidateCatalogCache } from "./catalogCache.js";
import { captureServerError } from "../_core/monitoring.js";

export async function expireDuePromotions(
  now: Date = new Date(),
  actor: string = "system"
): Promise<{ expiredCount: number; notifiedCount: number }> {
  const snap = await firestore.collection("products").get();
  let expiredCount = 0;
  const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  let notifiedCount = 0;
  let changedProducts = 0;

  for (const doc of snap.docs) {
    const data = doc.data() as any;
    if (!data.promotions || !Array.isArray(data.promotions)) continue;
    let changed = false;
    const updatedPromos = data.promotions.map((p: any) => {
      if (p.to && new Date(p.to) < now && p.status !== "expired") {
        expiredCount++;
        changed = true;
        return { ...p, status: "expired" };
      }
      if (p.to && new Date(p.to) <= sevenDaysLater && p.status !== "expired") {
        notifiedCount++;
      }
      return p;
    });
    if (changed) {
      changedProducts++;
      await doc.ref.set({ promotions: updatedPromos }, { merge: true });
    }
  }

  if (expiredCount > 0) {
    await firestore.collection("auditLogs").add({
      action: "promotions.auto_expire",
      actor,
      detail: `기한 만료 프로모션 ${expiredCount}건 자동 만료`,
      timestamp: new Date(),
    });
  }

  if (changedProducts > 0) {
    try {
      await invalidateCatalogCache();
    } catch (err) {
      captureServerError(err, { stage: "pricingPromotions.invalidateCatalogCache" });
    }
  }

  return { expiredCount, notifiedCount };
}
