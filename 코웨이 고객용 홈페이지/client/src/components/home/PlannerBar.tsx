import React from "react";
import { ArrowRight, RotateCcw, Share2 } from "lucide-react";
import { terms, budgets } from "./types";

interface PlannerBarProps {
  selectedProductCount: number;
  formattedTotalMonthlyFee: string;
  term: string;
  onTermChange: (term: string) => void;
  budget: string;
  onBudgetChange: (budget: string) => void;
  onOpenSummary: () => void;
  onOpenShare: () => void;
  onClearPlan: () => void;
  planNotice: string | null;
}

export function PlannerBar({
  selectedProductCount,
  formattedTotalMonthlyFee,
  term,
  onTermChange,
  budget,
  onBudgetChange,
  onOpenSummary,
  onOpenShare,
  onClearPlan,
  planNotice,
}: PlannerBarProps) {
  return (
    <footer className="rental-planner" aria-label="렌탈 플랜 요약 및 신청">
      {planNotice && (
        <div className="planner-notice" role="status" aria-live="polite">
          {planNotice}
        </div>
      )}

      <div className="planner-controls">
        <div className="control-group">
          <label htmlFor="term-select">약정</label>
          <select
            id="term-select"
            value={term}
            onChange={(e) => onTermChange(e.target.value)}
          >
            {terms.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <label htmlFor="budget-select">희망 예산</label>
          <select
            id="budget-select"
            value={budget}
            onChange={(e) => onBudgetChange(e.target.value)}
          >
            {budgets.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="planner-summary">
        <span>선택 <b>{selectedProductCount}개</b></span>
        <span className="monthly-total">
          <small>예상 월 합산</small>
          <b>월 {formattedTotalMonthlyFee}원~</b>
        </span>
      </div>

      <div className="planner-actions">
        {selectedProductCount > 0 && (
          <>
            <button
              className="planner-share"
              onClick={onOpenShare}
              aria-label="내 렌탈 플랜 공유하기"
            >
              <Share2 size={16} />
            </button>
            <button
              className="planner-reset"
              onClick={onClearPlan}
              aria-label="선택 플랜 비우기"
            >
              <RotateCcw size={15} />
            </button>
          </>
        )}
        <button
          className="planner-submit"
          onClick={onOpenSummary}
          disabled={selectedProductCount === 0}
        >
          <span>플랜 확인 및 상담 신청</span>
          <ArrowRight size={16} />
        </button>
      </div>
    </footer>
  );
}
