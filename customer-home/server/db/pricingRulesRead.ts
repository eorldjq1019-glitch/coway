import { firestore } from "../_core/firestore.js";
import { DEFAULT_PRICING_RULES, GlobalPricingRules } from "../../shared/pricing.js";
import { cachedPublicRead } from "./publicReadCache.js";

export async function loadPublicPricingRules(): Promise<GlobalPricingRules> {
  const doc = await firestore.collection("systemConfigs").doc("pricing_rules").get();
  if (!doc.exists) return DEFAULT_PRICING_RULES;
  const data = doc.data() as Partial<GlobalPricingRules>;
  return { ...DEFAULT_PRICING_RULES, ...data, version: data?.version || 1 };
}

export async function getPublicPricingRules(): Promise<GlobalPricingRules> {
  return cachedPublicRead("pricing:rules", loadPublicPricingRules);
}
