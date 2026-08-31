import React, { useState } from "react";
import { Sparkles, CreditCard, Gift, ShieldCheck } from "lucide-react";

interface CartBenefitCalculatorProps {
  selectedCount: number;
  rawTotalMonthly: number;
  term: string;
  onSelectTerm: (term: string) => void;
}

export function CartBenefitCalculator({
  selectedCount,
  rawTotalMonthly,
  term,
  onSelectTerm,
}: CartBenefitCalculatorProps) {
  const [applyCardDiscount, setApplyCardDiscount] = useState(true);

  // 결합 할인율 계산 (다다익선 프로모션)
  let bundleDiscountRate = 0;
  let bundleDiscountLabel = "단품 렌탈";
  if (selectedCount >= 4) {
    bundleDiscountRate = 0.15;
    bundleDiscountLabel = "4대 이상 15% 슈퍼 결합할인";
  } else if (selectedCount === 3) {
    bundleDiscountRate = 0.10;
    bundleDiscountLabel = "3대 패키지 10% 트리플 결합할인";
  } else if (selectedCount === 2) {
    bundleDiscountRate = 0.05;
    bundleDiscountLabel = "2대 패키지 5% 더블 결합할인";
  }

  const bundleDiscountAmount = Math.floor(rawTotalMonthly * bundleDiscountRate);
  const afterBundleTotal = Math.max(0, rawTotalMonthly - bundleDiscountAmount);
  const cardDiscountAmount = applyCardDiscount ? 15000 : 0;
  const finalEffectiveMonthly = Math.max(0, afterBundleTotal - cardDiscountAmount);

  return (
    <div className="cart-benefit-calc-card">
      {/* 1. 다다익선 결합할인 안내 프로그레스 */}
      <div className="benefit-bundle-banner">
        <div className="bundle-badge-row">
          <span className="bundle-glow-pill"><Sparkles size={11} /> {bundleDiscountLabel}</span>
          {selectedCount < 3 && (
            <span className="bundle-next-hint">1대 더 담으면 추가 5% 할인!</span>
          )}
        </div>

        {bundleDiscountAmount > 0 && (
          <div className="bundle-saved-row">
            <span>패키지 결합 매월 절약</span>
            <b>-월 {bundleDiscountAmount.toLocaleString()}원 할인</b>
          </div>
        )}
      </div>

      {/* 2. 약정 기간 선택 탭 (3년 / 5년 / 6년) */}
      <div className="benefit-term-selector">
        <span className="benefit-section-label">의무 약정 기간</span>
        <div className="term-btn-group">
          {["3년", "5년", "6년"].map((t) => (
            <button
              key={t}
              type="button"
              className={`term-pill-btn ${term === t ? "active" : ""}`}
              onClick={() => onSelectTerm(t)}
            >
              {t} {t === "5년" && <small>인기</small>}
            </button>
          ))}
        </div>
      </div>

      {/* 3. 제휴카드 할인 토글 */}
      <div className="benefit-card-toggle-row">
        <div className="card-info-left">
          <CreditCard size={15} className="card-icon" />
          <div>
            <b>코웨이 제휴카드 청구 할인</b>
            <small>전월 실적 30만원 시 매월 15,000원 캐시백</small>
          </div>
        </div>
        <button
          type="button"
          className={`card-checkbox-btn ${applyCardDiscount ? "checked" : ""}`}
          onClick={() => setApplyCardDiscount(!applyCardDiscount)}
        >
          {applyCardDiscount ? "적용됨 (-15,000원)" : "미적용"}
        </button>
      </div>

      {/* 4. 최종 예상 렌탈료 요약 박스 */}
      <div className="benefit-final-summary-box">
        <div className="final-row standard-row">
          <span>기본 정상 렌탈료</span>
          <s>월 {rawTotalMonthly.toLocaleString()}원</s>
        </div>
        {bundleDiscountAmount > 0 && (
          <div className="final-row discount-row">
            <span>다다익선 결합 할인</span>
            <span className="accent-red">- {bundleDiscountAmount.toLocaleString()}원</span>
          </div>
        )}
        {applyCardDiscount && (
          <div className="final-row discount-row">
            <span>제휴카드 혜택</span>
            <span className="accent-red">- 15,000원</span>
          </div>
        )}
        <div className="final-divider" />
        <div className="final-row total-highlight-row">
          <div>
            <span className="total-title">최종 체감 월 렌탈료</span>
            <small className="total-sub">등록비·설치비 전액 면제 (0원)</small>
          </div>
          <div className="total-price-wrap">
            <span className="total-amount">월 {finalEffectiveMonthly.toLocaleString()}</span>
            <span className="total-unit">원~</span>
          </div>
        </div>
      </div>
    </div>
  );
}
