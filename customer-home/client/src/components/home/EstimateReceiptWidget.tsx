import React from "react";
import { CreditCard, Sparkles, ReceiptText } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { computeEstimateReceipt } from "@/lib/estimateReceiptCalc";
import { computeRentalQuote } from "../../../../shared/rentalQuote";
import { getCardDiscount } from "@/lib/cardDiscount";
import { trpc } from "@/lib/trpc";

import { renderQuoteToPng } from "@/lib/quoteImage";
import { Download } from "lucide-react";

interface EstimateReceiptWidgetProps {
  totalMonthlyFee: number;
  selectedCount: number;
  term?: string;
  pricingRules?: any;
}

export function EstimateReceiptWidget({
  totalMonthlyFee,
  selectedCount,
  term = "3년 약정",
  pricingRules: propPricingRules,
}: EstimateReceiptWidgetProps) {
  const { t } = useI18n();
  const pricingQuery = trpc.pricingRules.get.useQuery(undefined, {
    staleTime: 300_000,
    enabled: !propPricingRules,
  });
  const rules = propPricingRules || pricingQuery.data;
  const cardDiscount = getCardDiscount(rules);
  const hasCardDiscount = cardDiscount > 0;
  const quote = computeRentalQuote({
    term: 60,
    careType: "self",
    bundleCount: selectedCount,
    simultaneous: selectedCount >= 2,
  });
  const { netMonthly, dailyCost } = computeEstimateReceipt(totalMonthlyFee, cardDiscount);

  const handleDownloadQuote = async () => {
    try {
      const url = await renderQuoteToPng({
        customerName: "고객",
        productName: `코웨이 렌탈 선택 상품 (${selectedCount}개)`,
        monthlyFee: totalMonthlyFee,
        afterCardMonthly: netMonthly,
        term: 60,
        careType: "self",
      });
      if (url) {
        const a = document.createElement("a");
        a.href = url;
        a.download = `coway_estimate_${new Date().toISOString().slice(0, 10)}.png`;
        a.click();
      }
    } catch {}
  };

  return (
    <div
      style={{
        background: "var(--card)",
        border: "1.5px solid var(--border)",
        borderRadius: "12px",
        padding: "14px 16px",
        marginTop: "10px",
        marginBottom: "12px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderBottom: "1px dashed var(--border)",
          paddingBottom: "8px",
          marginBottom: "10px",
        }}
      >
        <span
          style={{
            fontSize: "12px",
            fontWeight: 700,
            color: "var(--foreground)",
            display: "flex",
            alignItems: "center",
            gap: "5px",
          }}
        >
          <ReceiptText size={14} color="var(--primary)" /> {t("receipt.title")}
        </span>
        <span style={{ fontSize: "11px", color: "var(--muted-foreground)" }}>{t("receipt.selectedCount", { count: selectedCount })}</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted-foreground)" }}>
          <span>{t("receipt.step1Label", { term })}</span>
          <span style={{ textDecoration: "line-through" }}>{t("product.monthlyFeeVal", { fee: totalMonthlyFee.toLocaleString() })}</span>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", color: "var(--primary)", fontWeight: 600 }}>
          <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <CreditCard size={12} /> {t("receipt.step2Label")}
          </span>
          <span>{hasCardDiscount ? t("receipt.step2Val", { discount: cardDiscount.toLocaleString() }) : "상담 시 안내"}</span>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            paddingTop: "6px",
            borderTop: "1px solid var(--border)",
          }}
        >
          <span style={{ fontWeight: 800, color: "var(--foreground)", fontSize: "13px" }}>
            {t("receipt.step3Label")}
          </span>
          <span style={{ fontSize: "18px", fontWeight: 900, color: "var(--primary)" }}>
            {hasCardDiscount ? t("receipt.step3Val", { net: netMonthly.toLocaleString() }) : `월 ${totalMonthlyFee.toLocaleString()}원`}
          </span>
        </div>
      </div>

      <div
        style={{
          marginTop: "10px",
          background: "var(--muted)",
          border: "1px solid var(--border)",
          borderRadius: "8px",
          padding: "8px 10px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <span
          style={{
            fontSize: "11px",
            color: "var(--accent-orange)",
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            gap: "4px",
          }}
        >
          <Sparkles size={13} color="var(--accent-orange)" /> {t("receipt.step4Label")}
        </span>
        <span style={{ fontSize: "13px", fontWeight: 900, color: "var(--accent-orange)" }}>
          {t("receipt.step4Val", { daily: dailyCost.toLocaleString() })}
        </span>
      </div>

      <div style={{ marginTop: "6px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <small style={{ fontSize: "9px", color: "var(--muted-foreground)" }}>
          {t("legal.cardDiscountNotice")}
        </small>
        <button
          onClick={handleDownloadQuote}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            fontSize: "11px",
            color: "var(--primary)",
            background: "none",
            border: "none",
            cursor: "pointer",
            fontWeight: 600,
          }}
        >
          <Download size={12} /> 견적서 이미지
        </button>
      </div>
    </div>
  );
}
