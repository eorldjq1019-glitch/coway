export interface EstimateReceiptResult {
  netMonthly: number;
  dailyCost: number;
}

export function computeEstimateReceipt(
  totalMonthlyFee: number,
  cardDiscount: number = 15000
): EstimateReceiptResult {
  const netMonthly = Math.max(0, totalMonthlyFee - cardDiscount);
  const dailyCost = Math.floor(netMonthly / 30);
  return { netMonthly, dailyCost };
}
