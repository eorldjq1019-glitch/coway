import React, { useState } from "react";
import { Sparkles, CreditCard } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { RENTAL_TERMS, RentalTerm, parseLegacyTerm } from "@/lib/rentalTerm";
import { computeCartTotals, type CartQuoteProduct } from "@/lib/cartQuote";
import { DEFAULT_PRICING_RULES } from "../../../../../shared/pricing";
import { maxCardDiscount } from "@shared/cardDiscountSummary";
import { copyGuard } from "@/lib/copyGuard";
import { trpc } from "@/lib/trpc";

interface CartBenefitCalculatorProps {
  selectedProducts: CartQuoteProduct[];
  term: RentalTerm | string;
  onSelectTerm: (term: any) => void;
}

export function CartBenefitCalculator({
  selectedProducts,
  term,
  onSelectTerm,
}: CartBenefitCalculatorProps) {
  const { t } = useI18n();
  const { data: pricingRules = DEFAULT_PRICING_RULES } = trpc.pricingRules.get.useQuery(undefined, { staleTime: 60_000 });
  const [selectedCardIssuer, setSelectedCardIssuer] = useState<string>("");

  const selectedCard = pricingRules.cards.find((c) => c.issuer === selectedCardIssuer);
  const cardPeak = maxCardDiscount(selectedCard ? [selectedCard] : null);
  const cardDiscountAmount = cardPeak ? cardPeak.discount : 0;

  // 상품별 가격표를 약정 기간으로 다시 조회하므로 3년/5년/6년 탭이 실제 금액에 반영된다.
  const currentTermNum = parseLegacyTerm(term);
  const selectedCount = selectedProducts.length;
  const totals = computeCartTotals(selectedProducts, currentTermNum, pricingRules);
  const rawTotalMonthly = totals.rawMonthly;
  const bundleDiscountAmount = totals.bundleDiscount;
  const finalEffectiveMonthly = Math.max(0, totals.monthly - cardDiscountAmount);

  let bundleDiscountLabel = t("showroom.cart.singleRental");
  if (selectedCount >= 4) bundleDiscountLabel = t("showroom.cart.bundle4Plus");
  else if (selectedCount === 3) bundleDiscountLabel = t("showroom.cart.bundle3");
  else if (selectedCount === 2) bundleDiscountLabel = t("showroom.cart.bundle2");

  const hasRegWaived = pricingRules.bundle?.simultaneousWaivesRegistration && selectedCount >= 2;
  const feeExemptSub = hasRegWaived
    ? t("showroom.cart.feeExemptSub", { defaultValue: "등록비 면제 프로모션 적용" })
    : t("showroom.cart.feeNormalSub", { registrationFee: (pricingRules.registrationFee || 100000).toLocaleString(), defaultValue: `등록비 ${(pricingRules.registrationFee || 100000).toLocaleString()}원(10회 분납)` });
  copyGuard(feeExemptSub);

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

      {/* 3. 제휴카드 할인 선택 드롭다운 */}
      <div className="benefit-card-toggle-row">
        <div className="card-info-left">
          <CreditCard size={15} className="card-icon" />
          <div>
            <b>{t("showroom.cart.cardDiscountTitle")}</b>
            <small>{t("showroom.cart.cardDiscountDesc")}</small>
          </div>
        </div>
        <select
          value={selectedCardIssuer}
          onChange={(e) => setSelectedCardIssuer(e.target.value)}
          className="text-xs bg-background border border-border rounded px-2 py-1 text-foreground"
          aria-label={t("showroom.cart.cardDiscountTitle")}
        >
          <option value="">{t("showroom.cart.cardNotApplied")}</option>
          {pricingRules.cards.map((c) => (
            <option key={c.issuer} value={c.issuer}>
              {c.issuer} ({c.annualFee === null ? "연회비 카드사 확인" : `연회비 ${c.annualFee.toLocaleString()}원`})
            </option>
          ))}
        </select>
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
        {cardDiscountAmount > 0 && selectedCard && cardPeak && (
          <div className="final-row discount-row">
            <span>
              {t("showroom.cart.cardApplied", {
                issuer: selectedCard.issuer,
                tier: t("showroom.cart.tierSpend", {
                  spend: cardPeak.minSpend >= 10000 && cardPeak.minSpend % 10000 === 0 ? `${cardPeak.minSpend / 10000}만원` : `${cardPeak.minSpend.toLocaleString()}원`,
                  defaultValue: `전월 ${cardPeak.minSpend >= 10000 && cardPeak.minSpend % 10000 === 0 ? `${cardPeak.minSpend / 10000}만원` : `${cardPeak.minSpend.toLocaleString()}원`} 실적`,
                }),
                amount: cardDiscountAmount.toLocaleString(),
              })}
            </span>
            <span className="accent-red">{t("showroom.cart.minusPrice", { price: cardDiscountAmount.toLocaleString() })}</span>
          </div>
        )}
        <div className="final-divider" />
        <div className="final-row total-highlight-row">
          <div>
            <span className="total-title">
              {totals.exact ? t("showroom.cart.finalMonthlyTitle") : t("productDetail.estMonthlyFee")}
            </span>
            <small className="total-sub">{feeExemptSub}</small>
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
