import React from "react";

export interface IncomeSimulatorCategoryRowProps {
  category: string;
  count: number;
  rate: number | null;
  onChange: (diff: number) => void;
}

export function IncomeSimulatorCategoryRow({
  category,
  count,
  rate,
  onChange,
}: IncomeSimulatorCategoryRowProps) {
  const isConfigured = rate != null && rate > 0;
  const lineAmount = isConfigured ? count * rate : 0;

  return (
    <div className="flex items-center justify-between py-2 border-b border-[oklab(0_0_0/0.04)]">
      <div>
        <strong className="text-sm font-semibold text-foreground">{category}</strong>
        <small className="text-xs text-muted-foreground block">
          {isConfigured
            ? `${count}대 × 평균 ${rate.toLocaleString()}원 = ${lineAmount.toLocaleString()}원`
            : "단가 미설정"}
        </small>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(-1)}
          disabled={!isConfigured || count <= 0}
          aria-label={`${category} 대수 감소`}
          className="w-8 h-8 rounded-full border border-border bg-background text-foreground font-bold disabled:opacity-30 cursor-pointer"
        >
          -
        </button>
        <span className="w-8 text-center text-xs font-bold text-foreground">{count}대</span>
        <button
          type="button"
          onClick={() => onChange(1)}
          disabled={!isConfigured || count >= 10}
          aria-label={`${category} 대수 증가`}
          className="w-8 h-8 rounded-full border border-border bg-background text-foreground font-bold disabled:opacity-30 cursor-pointer"
        >
          +
        </button>
      </div>
    </div>
  );
}

export default IncomeSimulatorCategoryRow;
