import { ymdKst } from "../../shared/kst.js";
import { scheduleProductPricing } from "./pricingSchedule.js";

export function isPriceTableScheduled(
  priceTable: any,
  today = ymdKst()
): { scheduled: boolean; effectiveFrom?: string } {
  const effectiveFrom = priceTable?.effectiveFrom;
  if (effectiveFrom && effectiveFrom > today) {
    return { scheduled: true, effectiveFrom };
  }
  return { scheduled: false };
}

export async function maybeSchedulePriceTable(
  productId: string,
  priceTable: any,
  actor: string,
  today = ymdKst()
): Promise<{ scheduled: boolean; effectiveFrom?: string }> {
  const { scheduled, effectiveFrom } = isPriceTableScheduled(priceTable, today);
  if (scheduled && effectiveFrom) {
    await scheduleProductPricing(productId, { ...priceTable }, effectiveFrom, actor);
    return { scheduled: true, effectiveFrom };
  }
  return { scheduled: false };
}
