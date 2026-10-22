import { firestore } from "../_core/firestore.js";
import { DEFAULT_PRICING_RULES, GlobalPricingRules, GlobalPricingRulesSchema } from "../../shared/pricing.js";
import { cachedPublicRead } from "./publicReadCache.js";
import { captureServerError } from "../_core/monitoring.js";

export function normalizePricingVersion(v: unknown): number {
  return typeof v === "number" && Number.isSafeInteger(v) && v >= 1 ? v : 1;
}

export async function loadPublicPricingRules(): Promise<GlobalPricingRules> {
  const doc = await firestore.collection("systemConfigs").doc("pricing_rules").get();
  if (!doc.exists) return DEFAULT_PRICING_RULES;
  const rawData = doc.data() || {};
  const shape = GlobalPricingRulesSchema.shape;
  const validFields: Record<string, any> = {};
  const invalidKeys: string[] = [];

  for (const key of Object.keys(shape) as (keyof typeof shape)[]) {
    if (key in rawData && rawData[key] !== undefined) {
      const parsed = shape[key].safeParse(rawData[key]);
      if (parsed.success) {
        validFields[key] = parsed.data;
      } else {
        invalidKeys.push(key);
      }
    }
  }

  if (invalidKeys.length > 0) {
    captureServerError(new Error(`Invalid pricing rules fields: ${invalidKeys.join(", ")}`), {
      stage: "loadPublicPricingRules.safeParse",
      invalidKeys,
    });
  }

  return {
    ...DEFAULT_PRICING_RULES,
    ...validFields,
    version: normalizePricingVersion(validFields.version),
  };
}

export async function getPublicPricingRules(): Promise<GlobalPricingRules> {
  return cachedPublicRead("pricing:rules", loadPublicPricingRules);
}
