export interface PayoutItem {
  category: string;
  units: number;
}

export interface CommissionRates {
  perUnitKrw?: number | null;
  byCategory?: Record<string, number>;
  withholdingRate?: number;
  asOf?: string;
}

export interface PayoutLine {
  category: string;
  units: number;
  amount: number;
}

export interface PayoutResult {
  gross: number;
  withholding: number;
  net: number;
  lines: PayoutLine[];
}

export function computePayout(
  items: PayoutItem[],
  rates?: CommissionRates | null
): PayoutResult | null {
  if (!rates) return null;
  const defaultRate = rates.perUnitKrw ?? null;
  const byCat = rates.byCategory ?? {};

  if (defaultRate === null && Object.keys(byCat).length === 0) {
    return null;
  }

  const lines: PayoutLine[] = [];
  let gross = 0;

  for (const item of items) {
    const rate = byCat[item.category] ?? defaultRate ?? 0;
    const amount = Math.floor(Math.max(0, item.units) * rate);
    lines.push({
      category: item.category,
      units: item.units,
      amount,
    });
    gross += amount;
  }

  // 3.3% 원천징수 (소득세 3% + 지방소득세 0.3%, 1원 단위 절사)
  const incomeTax = Math.floor(gross * 0.03);
  const localIncomeTax = Math.floor(gross * 0.003);
  const withholding = incomeTax + localIncomeTax;
  const net = gross - withholding;

  return {
    gross,
    withholding,
    net,
    lines,
  };
}
