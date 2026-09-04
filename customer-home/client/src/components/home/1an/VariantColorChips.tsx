import React from "react";
import { Check } from "lucide-react";
import type { Variant } from "../../../../../shared/pricing";

interface Props {
  variants: Variant[];
  selectedVariantId?: string;
  onSelectVariant: (variantId: string) => void;
}

export function VariantColorChips({ variants, selectedVariantId, onSelectVariant }: Props) {
  if (!variants || variants.length === 0) return null;

  return (
    <div className="space-y-2">
      <label className="text-xs font-semibold text-foreground flex items-center justify-between">
        <span>색상 선택</span>
        <span className="text-[11px] font-normal text-muted-foreground">
          {variants.find((v) => v.id === selectedVariantId)?.colorName || "선택"}
        </span>
      </label>

      <div className="flex flex-wrap gap-2">
        {variants.map((v) => {
          const isSelected = v.id === selectedVariantId;
          const isSoldOut = v.status === "soldout";
          const isDiscontinued = v.status === "discontinued";

          if (isDiscontinued) return null;

          return (
            <button
              key={v.id}
              type="button"
              disabled={isSoldOut}
              onClick={() => onSelectVariant(v.id)}
              className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-all ${
                isSelected
                  ? "border-primary bg-primary/10 text-primary shadow-sm ring-1 ring-primary"
                  : isSoldOut
                  ? "opacity-50 border-dashed bg-muted/40 cursor-not-allowed text-muted-foreground"
                  : "border-border bg-background hover:border-primary/50 text-foreground"
              }`}
            >
              {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
              <span>{v.colorName}</span>
              {isSoldOut && (
                <span className="ml-1 text-[11px] px-1 py-0.2 rounded bg-destructive/10 text-destructive font-bold">
                  품절
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default VariantColorChips;
