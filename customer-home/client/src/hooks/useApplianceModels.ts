import { useMemo } from "react";
import { isApplianceMatch } from "@/lib/applianceCategoryMap";
import { Product } from "@/components/home/types";

export function useApplianceModels(applianceId: string, products: Product[] = []): Product[] {
  return useMemo(() => {
    if (!products || !Array.isArray(products) || products.length === 0) {
      return [];
    }

    return products.filter((product) => {
      // Exclude discontinued products
      if ((product as any).status === "discontinued") {
        return false;
      }
      return isApplianceMatch(applianceId, product.category);
    });
  }, [applianceId, products]);
}

export default useApplianceModels;
