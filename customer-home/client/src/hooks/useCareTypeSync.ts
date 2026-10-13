import { useEffect } from "react";
import { useFlag } from "@/contexts/FlagContext";
import { visibleCareTypes, defaultCareType } from "@/lib/careTypeVisibility";
import type { CareType } from "../../../shared/pricing";

export function useCareTypeSync(activeProduct: any, selectedCareType: CareType, setSelectedCareType: (c: CareType) => void): void {
  const selfOn = useFlag("filter_autodelivery");
  useEffect(() => {
    const list = activeProduct?.priceTable?.careTypes?.length
      ? activeProduct.priceTable.careTypes
      : [{ type: "visit" as const }, { type: "self" as const }];
    if (!visibleCareTypes(list, selfOn).some((c: { type: CareType }) => c.type === selectedCareType)) {
      setSelectedCareType(defaultCareType(list, selfOn));
    }
  }, [activeProduct, selfOn, selectedCareType]);
}
