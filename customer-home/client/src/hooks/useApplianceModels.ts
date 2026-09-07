import { useMemo } from "react";
import { isApplianceMatch } from "@/lib/applianceCategoryMap";
import { CATEGORY_LABELS } from "@shared/categoryLabels";
export { CATEGORY_LABELS };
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
      if (expectedCategory && product.category === expectedCategory) {
        return true;
      }
      return isApplianceMatch(applianceId, product.category);
    });
  }, [applianceId, products]);
}

export default useApplianceModels;
