export interface PriceCheckCurrent {
  monthlyFee?: number | null;
  priceTable?: any;
  promotions?: any;
}

export interface PriceCheckNext {
  monthlyFee?: number | null;
  priceTable?: any;
  promotions?: any;
  rentalPlans?: Record<string, number> | null;
}

function canonicalJson(obj: unknown): string {
  if (obj === null || obj === undefined) return "null";
  if (typeof obj !== "object") return JSON.stringify(obj);
  if (Array.isArray(obj)) {
    return "[" + obj.map(canonicalJson).join(",") + "]";
  }
  const keys = Object.keys(obj as Record<string, unknown>).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalJson((obj as Record<string, unknown>)[k])).join(",") + "}";
}

function normMonthlyFee(val?: number | null): number {
  if (val === undefined || val === null || val === 0) return 0;
  return Number(val) || 0;
}

function normPriceTable(val?: any): any {
  if (!val || typeof val !== "object") return null;
  if (Object.keys(val).length === 0) return null;
  return val;
}

function normPromotions(val?: any): any {
  if (!val) return null;
  if (Array.isArray(val) && val.length === 0) return null;
  return val;
}

function normRentalPlans(val?: Record<string, number> | null): Record<string, number> | null {
  if (!val || typeof val !== "object") return null;
  if (Object.keys(val).length === 0) return null;
  return val;
}

export function priceFieldsChanged(
  current: PriceCheckCurrent | null,
  currentPlans: Record<string, number>,
  next: PriceCheckNext
): boolean {
  const nextFee = normMonthlyFee(next.monthlyFee);
  const nextTable = normPriceTable(next.priceTable);
  const nextPromos = normPromotions(next.promotions);
  const nextPlans = normRentalPlans(next.rentalPlans);

  if (current === null) {
    if (nextFee > 0) return true;
    if (nextTable !== null) return true;
    if (nextPromos !== null) return true;
    if (nextPlans !== null) return true;
    return false;
  }

  if (next.monthlyFee !== undefined) {
    const curFee = normMonthlyFee(current.monthlyFee);
    if (curFee !== nextFee) return true;
  }

  if (next.priceTable !== undefined) {
    const curTable = normPriceTable(current.priceTable);
    if (canonicalJson(curTable) !== canonicalJson(nextTable)) return true;
  }

  if (next.promotions !== undefined) {
    const curPromos = normPromotions(current.promotions);
    if (canonicalJson(curPromos) !== canonicalJson(nextPromos)) return true;
  }

  if (next.rentalPlans !== undefined) {
    const curPlans = normRentalPlans(currentPlans);
    if (canonicalJson(curPlans) !== canonicalJson(nextPlans)) return true;
  }

  return false;
}
