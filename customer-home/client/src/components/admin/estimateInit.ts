export function estimateInitFrom(c: any): { monthly?: number; term?: 36 | 60 | 72 } {
  const m = Number(c?.quoteSnapshot?.monthlyFee ?? c?.quoteSnapshot?.result?.monthlyFee ?? c?.planJson?.monthlyTotal);
  const t = Number(c?.quoteSnapshot?.term);
  return {
    monthly: m > 0 ? m : undefined,
    term: t === 36 || t === 60 || t === 72 ? t : undefined,
  };
}
