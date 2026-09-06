export type ObjectionTab = "price" | "term" | "family" | "care";

export interface ObjectionScriptItem {
  title: string;
  script: string;
  point: string;
}

export interface SalesCopyPricing {
  monthlyFee?: number | string | null;
  dailyFee?: number | string | null;
}

export function renderSalesCopy(template: string, pricing?: SalesCopyPricing | null): string {
  if (!template) return "";
  let result = template;
  const monthlyVal = pricing?.monthlyFee != null
    ? (typeof pricing.monthlyFee === "number" ? `${pricing.monthlyFee.toLocaleString()}원` : String(pricing.monthlyFee))
    : "";
  const dailyVal = pricing?.dailyFee != null
    ? (typeof pricing.dailyFee === "number" ? `${pricing.dailyFee.toLocaleString()}원` : String(pricing.dailyFee))
    : "";
  result = result.replace(/\{monthlyFee\}/g, monthlyVal);
  result = result.replace(/\{dailyFee\}/g, dailyVal);
  return result;
}

export function getObjectionScript(tab: ObjectionTab): ObjectionScriptItem | null {
  return null;
}
