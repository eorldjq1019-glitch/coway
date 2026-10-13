import React from "react";
import { formatWon } from "@/lib/formatMoney";
import { useFlag } from "@/contexts/FlagContext";
import { visibleCareTypes, careLabel } from "@/lib/careTypeVisibility";
import type { PriceTable, TermMonths, CareType } from "../../../../../shared/pricing";

interface Props {
  priceTable?: PriceTable;
  channel?: "general" | "special";
  selectedTerm: TermMonths;
  selectedCareType: CareType;
  onSelectTerm: (term: TermMonths) => void;
  onSelectCareType: (careType: CareType) => void;
}

export function RentalTermPicker({
  priceTable,
  channel = "general",
  selectedTerm,
  selectedCareType,
  onSelectTerm,
  onSelectCareType,
}: Props) {
  const terms: TermMonths[] = priceTable?.terms && priceTable.terms.length > 0
    ? priceTable.terms
    : [36, 60, 72, 84];

  const allCareTypes = priceTable?.careTypes && priceTable.careTypes.length > 0
    ? priceTable.careTypes
    : [
        { type: "visit" as const, cycleMonths: 4, label: "방문관리" },
        { type: "self" as const, cycleMonths: 6, label: "셀프관리" },
      ];
  const selfOn = useFlag("filter_autodelivery");
  const careTypes = visibleCareTypes(allCareTypes, selfOn);

  const getCellFee = (term: TermMonths, careType: CareType): number | null => {
    if (!priceTable?.cells) return null;
    const directKey = `${channel}:${term}:${careType}`;
    if (priceTable.cells[directKey]?.monthlyFee) return priceTable.cells[directKey].monthlyFee;
    // 특판 셀 없으면 일반 셀 fallback
    const fallbackKey = `general:${term}:${careType}`;
    return priceTable.cells[fallbackKey]?.monthlyFee ?? null;
  };

  return (
    <div className="space-y-4">
      {/* 1. 약정 기간 선택 */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-foreground">의무약정 기간</label>
        <div className="grid grid-cols-4 gap-2">
          {terms.map((term) => {
            const isSelected = term === selectedTerm;
            const fee = getCellFee(term, selectedCareType);
            const isDisabled = fee === null;

            return (
              <button
                key={term}
                type="button"
                disabled={isDisabled}
                onClick={() => onSelectTerm(term)}
                className={`py-2 px-1 text-center rounded-lg border text-xs transition-all ${
                  isSelected
                    ? "border-primary bg-primary text-primary-foreground font-bold shadow-sm"
                    : isDisabled
                    ? "opacity-40 border-dashed bg-muted/40 cursor-not-allowed text-muted-foreground"
                    : "border-border bg-background hover:border-primary/50 text-foreground"
                }`}
              >
                <div>{term / 12}년 ({term}개월)</div>
                {fee !== null && (
                  <div className={`text-[11px] ${isSelected ? "text-primary-foreground/90" : "text-muted-foreground"}`}>
                    {formatWon(fee)}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. 관리 방식 선택 */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-foreground">케어 서비스 방식</label>
        <div className="grid grid-cols-2 gap-2">
          {careTypes.map((care) => {
            const isSelected = care.type === selectedCareType;
            const fee = getCellFee(selectedTerm, care.type);
            const isDisabled = fee === null;

            return (
              <button
                key={care.type}
                type="button"
                disabled={isDisabled}
                onClick={() => onSelectCareType(care.type)}
                className={`p-2.5 text-left rounded-lg border text-xs transition-all ${
                  isSelected
                    ? "border-primary bg-primary/10 text-primary font-bold shadow-sm ring-1 ring-primary"
                    : isDisabled
                    ? "opacity-40 border-dashed bg-muted/40 cursor-not-allowed text-muted-foreground"
                    : "border-border bg-background hover:border-primary/50 text-foreground"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span>{careLabel(care.type, care.label, selfOn)}</span>
                  <span className="text-[11px] font-normal text-muted-foreground">
                    {care.cycleMonths}개월 주기
                  </span>
                </div>
                {fee !== null && (
                  <div className="text-[11px] font-mono mt-1 text-muted-foreground">
                    {formatWon(fee)}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default RentalTermPicker;
