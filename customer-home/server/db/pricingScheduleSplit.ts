import { ymdKst } from "../../shared/kst.js";
import { scheduleProductPricing } from "./pricingSchedule.js";

export async function maybeSchedulePriceTable(
  productId: string,
  priceTable: any,
  actor: string,
  today = ymdKst()
): Promise<{ scheduled: boolean; effectiveFrom?: string }> {
  const effectiveFrom = priceTable?.effectiveFrom;
  if (effectiveFrom && effectiveFrom > today) {
    await scheduleProductPricing(productId, { ...priceTable }, effectiveFrom, actor);
    return { scheduled: true, effectiveFrom };
  }
  return { scheduled: false };
}
