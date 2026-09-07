import { useMemo } from "react";
import { isApplianceMatch } from "@/lib/applianceCategoryMap";
import { CATEGORY_LABELS, resolveCategoryAlias } from "@shared/categoryLabels";
export { CATEGORY_LABELS, resolveCategoryAlias };
import { Product } from "@/components/home/types";

export function useApplianceModels(applianceId: string, products: Product[] = []): Product[] {
  return useMemo(() => {
    if (!products || !Array.isArray(products) || products.length === 0) {
      return [];
    }

    const expectedCategory = CATEGORY_LABELS[applianceId];

    return products.filter((product) => {
      if ((product as any).status === "discontinued") {
        return false;
      }
      const normCat = resolveCategoryAlias(product.category);
      if (expectedCategory && (product.category === expectedCategory || normCat === expectedCategory)) {
        return true;
      }
      return isApplianceMatch(applianceId, product.category) || isApplianceMatch(applianceId, normCat);
    });
  }, [applianceId, products]);
}

export default useApplianceModels;
