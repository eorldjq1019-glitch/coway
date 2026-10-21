import type { StoreCategoryNode } from "@shared/storeTypes";
import { resolveCategoryAlias } from "@shared/categoryLabels";
import { resolveCategoryProducts } from "@shared/storeCategoryResolve";
import { sortProducts } from "../store/storePageLogic";
import { categoryLabel } from "./adminCategoryLabels";

export interface AdminProductTab {
  id: string;
  slug: string;
  name: string;
  label: string;
  visible: boolean;
  count: number;
  productIds: string[];
  products: any[];
  subTabs: AdminProductTab[];
  isUnclassified?: boolean;
}

export function buildTabs(
  tree: StoreCategoryNode[] | null | undefined,
  products: any[]
): AdminProductTab[] {
  const safeProducts = Array.isArray(products) ? products : [];
  const sortedAll = sortProducts(safeProducts, "recommend");

  if (!tree || tree.length === 0) {
    const categories = Array.from(
      new Set(
        safeProducts
          .map((p) => p?.category)
          .filter((c): c is string => Boolean(c && String(c).trim()))
      )
    );
    const noCatProds = sortedAll.filter((p) => !p?.category || !String(p.category).trim());

    const allTab: AdminProductTab = {
      id: "all",
      slug: "all",
      name: "전체",
      label: "전체",
      visible: true,
      count: safeProducts.length,
      productIds: sortedAll.map((p) => p.id),
      products: sortedAll,
      subTabs: [],
    };

    const catTabs: AdminProductTab[] = categories.map((cat) => {
      const prods = sortedAll.filter((p) => p.category === cat);
      const name = categoryLabel(cat);
      return {
        id: cat,
        slug: cat,
        name,
        label: name,
        visible: true,
        count: prods.length,
        productIds: prods.map((p) => p.id),
        products: prods,
        subTabs: [],
      };
    });

    const fallbackTabs = [allTab, ...catTabs];
    if (noCatProds.length > 0) {
      fallbackTabs.push({
        id: "unclassified",
        slug: "unclassified",
        name: "분류 없음",
        label: "분류 없음",
        visible: true,
        count: noCatProds.length,
        productIds: noCatProds.map((p) => p.id),
        products: noCatProds,
        subTabs: [],
        isUnclassified: true,
      });
    }
    return fallbackTabs;
  }

  const productMap = new Map<string, any>();
  for (const p of safeProducts) {
    if (p?.id) productMap.set(p.id, p);
  }

  const aliasResolvedProducts = safeProducts.map((p) => ({
    ...p,
    category: resolveCategoryAlias(p?.category) || p?.category || "",
  }));

  const resolvedTree = resolveCategoryProducts(tree, aliasResolvedProducts);

  const assignedIds = new Set<string>();
  for (const root of resolvedTree) {
    for (const id of root.productIds || []) assignedIds.add(id);
    for (const child of root.children || []) {
      for (const id of child.productIds || []) assignedIds.add(id);
    }
  }

  const unclassifiedProds = sortProducts(
    safeProducts.filter((p) => p?.id && !assignedIds.has(p.id)),
    "recommend"
  );

  const rootTabs: AdminProductTab[] = resolvedTree.map((root) => {
    const rawRootProds = (root.productIds || []).map((id) => productMap.get(id)).filter(Boolean);
    const sortedRootProds = sortProducts(rawRootProds, "recommend");
    const rootIds = sortedRootProds.map((p) => p.id);
    const rootLabel = root.visible === false ? `${root.name} (숨김)` : root.name;

    const childTabs: AdminProductTab[] = (root.children || []).map((child) => {
      const rawChildProds = (child.productIds || []).map((id) => productMap.get(id)).filter(Boolean);
      const sortedChildProds = sortProducts(rawChildProds, "recommend");
      const childIds = sortedChildProds.map((p) => p.id);
      const childLabel = child.visible === false ? `${child.name} (숨김)` : child.name;
      return {
        id: child.id,
        slug: child.slug,
        name: child.name,
        label: childLabel,
        visible: child.visible !== false,
        count: childIds.length,
        productIds: childIds,
        products: sortedChildProds,
        subTabs: [],
      };
    });

    return {
      id: root.id,
      slug: root.slug,
      name: root.name,
      label: rootLabel,
      visible: root.visible !== false,
      count: rootIds.length,
      productIds: rootIds,
      products: sortedRootProds,
      subTabs: childTabs,
    };
  });

  const unclassifiedTab: AdminProductTab = {
    id: "unclassified",
    slug: "unclassified",
    name: "분류 없음",
    label: "분류 없음",
    visible: true,
    count: unclassifiedProds.length,
    productIds: unclassifiedProds.map((p) => p.id),
    products: unclassifiedProds,
    subTabs: [],
    isUnclassified: true,
  };

  return [...rootTabs, unclassifiedTab];
}
