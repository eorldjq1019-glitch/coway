import React, { useState } from "react";
import { Sparkles, CreditCard, Gift, ShieldCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { RENTAL_TERMS, RentalTerm, parseLegacyTerm } from "@/lib/rentalTerm";
import { computeRentalQuote } from "../../../../../shared/rentalQuote";

interface CartBenefitCalculatorProps {
  selectedCount: number;
  rawTotalMonthly: number;
  term: RentalTerm | string;
  onSelectTerm: (term: any) => void;
}

export function CartBenefitCalculator({
  selectedCount,
  rawTotalMonthly,
  term,
  onSelectTerm,
}: CartBenefitCalculatorProps) {
  const { t } = useI18n();
  const [applyCardDiscount, setApplyCardDiscount] = useState(true);

  // 결합 할인 규칙 계산: 2대 이상이면 동시구매 결합할인 적용
  const bundleRule = selectedCount >= 2 ? "simultaneous" : "none";
  const quoteResult = computeRentalQuote({
    term: typeof term === "number" ? (term as any) : 60,
    careType: "self",
    bundleCount: selectedCount,
    simultaneous: selectedCount >= 2,
  });

  let bundleDiscountRate = 0;
  let bundleDiscountLabel = t("showroom.cart.singleRental");
  if (selectedCount >= 4) {
    bundleDiscountRate = 0.15;
    bundleDiscountLabel = t("showroom.cart.bundle4Plus");
  } else if (selectedCount === 3) {
    bundleDiscountRate = 0.10;
    bundleDiscountLabel = t("showroom.cart.bundle3");
  } else if (selectedCount === 2) {
    bundleDiscountRate = quoteResult?.bundleRule === "simultaneous" ? 0.10 : 0.05;
    bundleDiscountLabel = t("showroom.cart.bundle2");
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
            <span className="bundle-next-hint">{t("showroom.cart.addOneMoreHint")}</span>
          )}
        </div>

        {bundleDiscountAmount > 0 && (
          <div className="bundle-saved-row">
            <span>{t("showroom.cart.packageMonthlySaved")}</span>
            <b>{t("showroom.cart.packageMonthlySavedAmount", { amount: bundleDiscountAmount.toLocaleString() })}</b>
          </div>
        )}
      </div>

      {/* 2. 약정 기간 선택 탭 (3년 / 5년 / 6년) */}
      <div className="benefit-term-selector">
        <span className="benefit-section-label">{t("showroom.cart.mandatoryTerm")}</span>
        <div className="term-btn-group">
          {RENTAL_TERMS.map((tMonths) => {
            const currentTermNum = typeof term === "number" ? term : parseLegacyTerm(term);
            const termKey = tMonths === 36 ? "showroom.cart.term3Years" : tMonths === 60 ? "showroom.cart.term5Years" : "showroom.cart.term6Years";
            return (
              <button
                key={tMonths}
                type="button"
                className={`term-pill-btn ${currentTermNum === tMonths ? "active" : ""}`}
                onClick={() => onSelectTerm(tMonths)}
              >
                {t(termKey)} {tMonths === 60 && <small>{t("showroom.cart.popular")}</small>}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. 제휴카드 할인 토글 */}
      <div className="benefit-card-toggle-row">
        <div className="card-info-left">
          <CreditCard size={15} className="card-icon" />
          <div>
            <b>{t("showroom.cart.cardDiscountTitle")}</b>
            <small>{t("showroom.cart.cardDiscountDesc")}</small>
          </div>
        </div>
        <button
          type="button"
          className={`card-checkbox-btn ${applyCardDiscount ? "checked" : ""}`}
          onClick={() => setApplyCardDiscount(!applyCardDiscount)}
        >
          {applyCardDiscount ? t("showroom.cart.cardApplied") : t("showroom.cart.cardNotApplied")}
        </button>
      </div>

      {/* 4. 최종 예상 렌탈료 요약 박스 */}
      <div className="benefit-final-summary-box">
        <div className="final-row standard-row">
          <span>{t("showroom.cart.rawTotalMonthly")}</span>
          <s>{t("showroom.cart.monthlyPrice", { price: rawTotalMonthly.toLocaleString() })}</s>
        </div>
        {bundleDiscountAmount > 0 && (
          <div className="final-row discount-row">
            <span>{t("showroom.cart.bundleDiscount")}</span>
            <span className="accent-red">{t("showroom.cart.minusPrice", { price: bundleDiscountAmount.toLocaleString() })}</span>
          </div>
        )}
        {applyCardDiscount && (
          <div className="final-row discount-row">
            <span>{t("showroom.cart.cardDiscount")}</span>
            <span className="accent-red">{t("showroom.cart.minusPrice", { price: "15,000" })}</span>
          </div>
        )}
        <div className="final-divider" />
        <div className="final-row total-highlight-row">
          <div>
            <span className="total-title">{t("showroom.cart.finalMonthlyTitle")}</span>
            <small className="total-sub">{t("showroom.cart.feeExemptSub")}</small>
          </div>
          <div className="total-price-wrap">
            <span className="total-amount">{t("showroom.cart.monthlyPrefix", { price: finalEffectiveMonthly.toLocaleString() })}</span>
            <span className="total-unit">{t("showroom.cart.priceSuffix")}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
