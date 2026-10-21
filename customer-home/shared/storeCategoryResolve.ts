import type { StoreCategory, StoreCategoryNode } from "./storeTypes.js";

export function resolveCategoryProducts<
  P extends { id: string; category?: string | null; sortOrder?: number }
>(
  tree: StoreCategoryNode[],
  products: P[]
): StoreCategoryNode[] {
  const productOrderMap = new Map(products.map((p, idx) => [p.id, p.sortOrder ?? idx]));
  const sortIds = (ids: string[]) =>
    Array.from(new Set(ids)).sort(
      (a, b) => (productOrderMap.get(a) ?? 99999) - (productOrderMap.get(b) ?? 99999)
    );
  const resolveSingle = (cat: StoreCategory): string[] => {
    const catSet = new Set(cat.productCategories || []);
    const matching = products
      .filter((p) => p.category && catSet.has(p.category))
      .map((p) => p.id);
    const inc = cat.includeProductIds || [];
    const exc = new Set(cat.excludeProductIds || []);
    return sortIds([...matching, ...inc].filter((id) => !exc.has(id)));
  };
  return tree.map((root) => {
    const resolvedChildren = root.children.map((child) => ({
      ...child,
      productIds: resolveSingle(child),
      children: [],
    }));
    const rootProductIds =
      resolvedChildren.length > 0
        ? sortIds(resolvedChildren.flatMap((c) => c.productIds || []))
        : resolveSingle(root);
    return { ...root, productIds: rootProductIds, children: resolvedChildren };
  });
}
