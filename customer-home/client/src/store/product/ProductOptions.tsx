import React from "react";
import type { TermMonths, CareType, GlobalPricingRules } from "@shared/pricing";
import { STORE_TEXT } from "../storeTexts";
import { colorChoices } from "../storePageLogic";
import { showTypeButtons, type TypeOptionItem } from "../storeTypeOptions";

interface ProductOptionsProps {
  product: any;
  rules?: GlobalPricingRules | null;
  selectedVariantId?: string;
  onSelectVariant: (id: string) => void;
  selectedTerm: TermMonths;
  onSelectTerm: (term: TermMonths) => void;
  availableTermsList: TermMonths[];
  selectedCareType: CareType;
  onSelectCareType: (care: CareType) => void;
  availableCareList: CareType[];
  selectedCardIssuer: string;
  onSelectCardIssuer: (issuer: string) => void;
  typeOptions?: TypeOptionItem[];
  selectedTypeIndex?: number;
  onSelectType?: (index: number) => void;
  variantsForColor?: any[];
}

export function ProductOptions({
  product,
  rules,
  selectedVariantId,
  onSelectVariant,
  selectedTerm,
  onSelectTerm,
  availableTermsList,
  selectedCareType,
  onSelectCareType,
  availableCareList,
  selectedCardIssuer,
  onSelectCardIssuer,
  typeOptions,
  selectedTypeIndex = 0,
  onSelectType,
  variantsForColor,
}: ProductOptionsProps) {
  const variants = variantsForColor || product?.variants || [];
  const choices = colorChoices(variants);
  const selectedVariant = variants.find((v: any) => v.id === selectedVariantId);
  const isTypeVisible = showTypeButtons(typeOptions);

  return (
    <div className="flex flex-col gap-5 py-4 border-y border-border/60">
      {/* 타입 선택 */}
      {isTypeVisible && typeOptions && (
        <div className="flex flex-col gap-2">
          <label className="text-xs font-semibold text-foreground">
            {STORE_TEXT.selectType}
          </label>
          <div className="flex flex-wrap gap-2">
            {typeOptions.map((opt, idx) => {
              const isSelected = selectedTypeIndex === idx;
              return (
                <button
                  key={`${opt.typeLabel}-${idx}`}
                  type="button"
                  onClick={() => onSelectType?.(idx)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors min-h-[38px] ${
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground font-semibold"
                      : "border-border bg-background text-foreground hover:border-primary/60"
                  }`}
                >
                  {opt.typeLabel}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 색상 선택 */}
      {choices.length > 0 && (
        <div className="flex flex-col gap-2">
          <label className="text-xs font-semibold text-foreground">
            {STORE_TEXT.selectColor}
          </label>
          <div className="flex flex-wrap gap-2">
            {choices.map((choice) => {
              const isSelected = selectedVariant?.colorName === choice.colorName;
              return (
                <button
                  key={choice.colorName}
                  type="button"
                  onClick={() => onSelectVariant(choice.variantId)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors min-h-[38px] ${
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground font-semibold"
                      : "border-border bg-background text-foreground hover:border-primary/60"
                  }`}
                >
                  {choice.colorName}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 관리 방식 선택 */}
      {availableCareList.length > 0 && (
        <div className="flex flex-col gap-2">
          <label className="text-xs font-semibold text-foreground">
            {STORE_TEXT.selectCare}
          </label>
          <div className="grid grid-cols-2 gap-2">
            {availableCareList.map((care) => {
              const isSelected = care === selectedCareType;
              const label = care === "visit" ? STORE_TEXT.careTypeVisit : STORE_TEXT.careTypeSelf;
              return (
                <button
                  key={care}
                  type="button"
                  onClick={() => onSelectCareType(care)}
                  className={`px-3 py-2 rounded-md text-xs font-medium border transition-colors min-h-[44px] ${
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground font-semibold"
                      : "border-border bg-background text-foreground hover:border-primary/60"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          {availableCareList.length === 1 && (
            <p className="text-xs text-muted-foreground">
              {STORE_TEXT.careOnlyNotice(
                availableCareList[0] === "visit" ? STORE_TEXT.careTypeVisit : STORE_TEXT.careTypeSelf
              )}
            </p>
          )}
        </div>
      )}

      {/* 약정 기간 선택 */}
      {availableTermsList.length > 0 && (
        <div className="flex flex-col gap-2">
          <label className="text-xs font-semibold text-foreground">
            {STORE_TEXT.selectTerm}
          </label>
          <div className="grid grid-cols-3 md:grid-cols-4 gap-2">
            {availableTermsList.map((term) => {
              const isSelected = term === selectedTerm;
              return (
                <button
                  key={term}
                  type="button"
                  onClick={() => onSelectTerm(term)}
                  className={`px-3 py-2 rounded-md text-xs font-medium border transition-colors min-h-[44px] ${
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground font-semibold"
                      : "border-border bg-background text-foreground hover:border-primary/60"
                  }`}
                >
                  {STORE_TEXT.termMonths(term)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 제휴카드 선택 */}
      {rules?.cards && rules.cards.length > 0 && (
        <div className="flex flex-col gap-2">
          <label className="text-xs font-semibold text-foreground">
            {STORE_TEXT.selectCard}
          </label>
          <select
            value={selectedCardIssuer}
            onChange={(e) => onSelectCardIssuer(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-background border border-border rounded-md text-foreground focus:outline-none focus:border-primary min-h-[44px]"
          >
            <option value="">{STORE_TEXT.noCardSelect}</option>
            {rules.cards.map((c: any) => (
              <option key={c.issuer} value={c.issuer}>
                {c.issuer}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

export default ProductOptions;
