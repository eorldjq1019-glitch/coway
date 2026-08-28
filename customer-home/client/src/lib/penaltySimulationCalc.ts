export interface PenaltySimulationResult {
  remainingMonths: number;
  estimatedPenalty: number;
  isMatured: boolean;
}

export function computePenalty(
  totalMonthlyFee: number,
  termMonths: number,
  usedMonths: number
): PenaltySimulationResult {
  const remainingMonths = Math.max(0, termMonths - usedMonths);
  const estimatedPenalty = Math.floor(remainingMonths * totalMonthlyFee * 0.1);
  const isMatured = usedMonths >= termMonths;

  return {
    remainingMonths,
    estimatedPenalty,
    isMatured,
  };
}
