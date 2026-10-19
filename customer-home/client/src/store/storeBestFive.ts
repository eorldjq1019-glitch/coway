import type { StoreCategoryNode } from "@shared/storeTypes";

export function pickBestFive(
  node: StoreCategoryNode,
  productsById: Record<string, any>,
  auto: any[]
): any[] {
  const bestIds = node?.bestProductIds || [];
  if (bestIds.length === 0) return (auto || []).slice(0, 5);
  const chosen: any[] = [];
  const chosenIds = new Set<string>();
  for (const id of bestIds) {
    const prod = productsById?.[id];
    if (prod && !chosenIds.has(prod.id ?? id)) {
      chosen.push(prod);
      chosenIds.add(prod.id ?? id);
      if (chosen.length >= 5) return chosen;
    }
  }
  for (const prod of auto || []) {
    const id = prod?.id;
    if (id && !chosenIds.has(id)) {
      chosen.push(prod);
      chosenIds.add(id);
      if (chosen.length >= 5) break;
    }
  }
  return chosen;
}
