import React from "react";
import { Check } from "lucide-react";
import type { Variant } from "../../../../../shared/pricing";
import { variantDisplayLabel, variantGroupKind, VARIANT_KIND_LABELS } from "@shared/variantLabel";

interface Props {
  variants: Variant[];
  selectedVariantId?: string;
  onSelectVariant: (variantId: string) => void;
}

/**
 * 고를 것이 있는지 판단한다.
 * 색상 이름이 전부 비었거나 "기본"이면 칩을 그려도 "기본 기본 기본"이 될 뿐이다.
 * 매트리스처럼 사이즈로 갈리는 제품은 모델코드에서 사이즈를 읽어 보여준다.
 */
export function hasChoosableColors(variants: Variant[] | undefined): boolean {
  const usable = (variants ?? []).filter((v) => v.status !== "discontinued");
  return variantGroupKind(usable) !== "none";
}

export function VariantColorChips({ variants, selectedVariantId, onSelectVariant }: Props) {
  const usableVariants = (variants ?? []).filter((v) => v.status !== "discontinued");
  const kind = variantGroupKind(usableVariants);
  if (kind === "none") return null;

  return (
    <div className="space-y-2">
      <label className="text-xs font-semibold text-foreground flex items-center justify-between">
        <span>{VARIANT_KIND_LABELS[kind]} 선택</span>
        <span className="text-[11px] font-normal text-muted-foreground">
          {(() => {
            const picked = usableVariants.find((v) => v.id === selectedVariantId);
            return picked ? variantDisplayLabel(picked) || "선택" : "선택";
          })()}
        </span>
      </label>

      <div className="flex flex-wrap gap-2">
        {usableVariants.map((v) => {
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
              <span>{variantDisplayLabel(v)}</span>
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
