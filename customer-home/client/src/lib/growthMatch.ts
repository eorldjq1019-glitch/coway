export function promotionsFor<T extends { productIds: string[] }>(productId: string, promotions: T[]): T[] {
  return promotions.filter((p) => p.productIds.length === 0 || p.productIds.includes(productId));
}

export function relatedFor(productId: string, combos: { productIds: string[] }[], max = 4): string[] {
  const out: string[] = [];
  for (const c of combos) {
    if (!c.productIds.includes(productId)) continue;
    for (const id of c.productIds) {
      if (id !== productId && !out.includes(id)) out.push(id);
    }
  }
  return out.slice(0, max);
}
