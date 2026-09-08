import React from "react";
import { Check, Layers, Plus } from "lucide-react";
import { VariantColorChips } from "./VariantColorChips";
import { formatMonthlyOrInquiry } from "@/lib/priceLabel";

interface Props {
  variants: any[];
  selectedVariantId?: string;
  onSelectVariant: (variantId: string) => void;
  activeModelName: string;
  monthlyFee?: number | null;
  isSelected: boolean;
  canAdd: boolean;
  onOpenSheet: () => void;
  onToggleCart: () => void;
  t: (key: string, opts?: Record<string, unknown>) => string;
}

/**
 * 실사 뷰 하단 캡슐 — 색상/사이즈 칩, 제품명·가격, 라인업·담기 버튼.
 * 화면 파일이 200줄을 넘어 여기로 분리했다(동작 변경 없음).
 */
export function RealsceneCapsuleBar({
  variants,
  selectedVariantId,
  onSelectVariant,
  activeModelName,
  monthlyFee,
  isSelected,
  canAdd,
  onOpenSheet,
  onToggleCart,
  t,
}: Props) {
  return (
    <div className="mobile-slim-capsule-anchor">
      {variants.length > 0 && (
        <div className="realscene-variants-bar mb-2 flex justify-center pointer-events-auto">
          <VariantColorChips variants={variants} selectedVariantId={selectedVariantId} onSelectVariant={onSelectVariant} />
        </div>
      )}
      <div className="slim-floating-capsule-bar">
        <button type="button" className="capsule-info-toggle-btn" onClick={onOpenSheet}>
          <span className="capsule-name">{activeModelName}</span>
          <span className="capsule-price">{formatMonthlyOrInquiry(monthlyFee, t)}</span>
        </button>
        <div className="capsule-actions-row">
          <button type="button" className="capsule-models-btn" onClick={onOpenSheet} aria-label={t("a11y.realscene.lineup")}>
            <Layers size={13} />
            <span>{t("showroom.realscene.lineupBtn")}</span>
          </button>
          <button
            type="button"
            className={`capsule-cart-toggle-btn ${isSelected ? "is-active" : ""}`}
            onClick={onToggleCart}
            disabled={!canAdd}
            title={!canAdd ? t("realscene.noProductForCategory") : undefined}
            aria-label={t("a11y.realscene.addPlan")}
          >
            {isSelected ? (
              <>
                <Check size={13} /> {t("showroom.cart.added")}
              </>
            ) : (
              <>
                <Plus size={13} /> {t("showroom.realscene.addBtn")}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
