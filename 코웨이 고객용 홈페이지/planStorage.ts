export type StoredRentalPlan = {
  productIds: string[];
  term: string;
  budget: string;
  savedAt: string;
};

export function parseStoredRentalPlan(
  rawPlan: string | null,
  availableProductIds: string[],
  allowedTerms: string[],
  allowedBudgets: string[]
): StoredRentalPlan | null {
  if (!rawPlan) return null;
  try {
    const parsed = JSON.parse(rawPlan) as StoredRentalPlan;
    const productIds = parsed.productIds?.filter((id) => availableProductIds.includes(id)) ?? [];
    if (!productIds.length || !allowedTerms.includes(parsed.term) || !allowedBudgets.includes(parsed.budget)) return null;
    return { ...parsed, productIds };
  } catch {
    return null;
  }
}
