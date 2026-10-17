import { firestore } from "../_core/firestore.js";
import { DEFAULT_PRICING_RULES, GlobalPricingRules, GlobalPricingRulesSchema } from "../../shared/pricing.js";
import { cachedPublicRead } from "./publicReadCache.js";
import { captureServerError } from "../_core/monitoring.js";

export async function loadPublicPricingRules(): Promise<GlobalPricingRules> {
  const doc = await firestore.collection("systemConfigs").doc("pricing_rules").get();
  if (!doc.exists) return DEFAULT_PRICING_RULES;
  const rawData = doc.data();
  const parsed = GlobalPricingRulesSchema.partial().safeParse(rawData);
  if (!parsed.success) {
    captureServerError(parsed.error, { stage: "loadPublicPricingRules.safeParse" });
    const fallbackVersion = typeof rawData?.version === "number" ? rawData.version : DEFAULT_PRICING_RULES.version || 1;
    return { ...DEFAULT_PRICING_RULES, version: fallbackVersion };
  }
  const data = parsed.data;
  return { ...DEFAULT_PRICING_RULES, ...data, version: data.version || 1 };
}

export async function getPublicPricingRules(): Promise<GlobalPricingRules> {
  return cachedPublicRead("pricing:rules", loadPublicPricingRules);
}
