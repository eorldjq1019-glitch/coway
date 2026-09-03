import React from "react";
import { CreditCard, Sparkles, ReceiptText } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { computeEstimateReceipt } from "@/lib/estimateReceiptCalc";
import { computeRentalQuote } from "../../../../shared/rentalQuote";

import { renderQuoteToPng } from "@/lib/quoteImage";
import { Download } from "lucide-react";

interface EstimateReceiptWidgetProps {
  totalMonthlyFee: number;
  selectedCount: number;
  term?: string;
}

export function EstimateReceiptWidget({
  totalMonthlyFee,
  selectedCount,
  term = "3년 약정",
}: EstimateReceiptWidgetProps) {
  const { t } = useI18n();
  const CARD_DISCOUNT = 15000;
  const quote = computeRentalQuote({
    term: 60,
    careType: "self",
    bundleCount: selectedCount,
    simultaneous: selectedCount >= 2,
  });
  const { netMonthly, dailyCost } = computeEstimateReceipt(totalMonthlyFee, CARD_DISCOUNT);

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
        background: "linear-gradient(135deg, #fdfbf9 0%, #f9f5f0 100%)",
        border: "1.5px solid #e7dfd5",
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
          borderBottom: "1px dashed #d5c8b8",
          paddingBottom: "8px",
          marginBottom: "10px",
        }}
      >
        <span
          style={{
            fontSize: "12px",
            fontWeight: 700,
            color: "#6b5443",
            display: "flex",
            alignItems: "center",
            gap: "5px",
          }}
        >
          <ReceiptText size={14} color="#a25530" /> {t("receipt.title")}
        </span>
        <span style={{ fontSize: "11px", color: "#8c796d" }}>{t("receipt.selectedCount", { count: selectedCount })}</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", color: "#78716c" }}>
          <span>{t("receipt.step1Label", { term })}</span>
          <span style={{ textDecoration: "line-through" }}>{t("product.monthlyFeeVal", { fee: totalMonthlyFee.toLocaleString() })}</span>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", color: "#059669", fontWeight: 600 }}>
          <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <CreditCard size={12} /> {t("receipt.step2Label")}
          </span>
          <span>{t("receipt.step2Val", { discount: CARD_DISCOUNT.toLocaleString() })}</span>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            paddingTop: "6px",
            borderTop: "1px solid #e7dfd5",
          }}
        >
          <span style={{ fontWeight: 800, color: "#1f2937", fontSize: "13px" }}>
            {t("receipt.step3Label")}
          </span>
          <span style={{ fontSize: "18px", fontWeight: 900, color: "#a25530" }}>
            {t("receipt.step3Val", { net: netMonthly.toLocaleString() })}
          </span>
        </div>
      </div>

      <div
        style={{
          marginTop: "10px",
          background: "#fff",
          border: "1px solid #fed7aa",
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
            color: "#c2410c",
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            gap: "4px",
          }}
        >
          <Sparkles size={13} color="#ea580c" /> {t("receipt.step4Label")}
        </span>
        <span style={{ fontSize: "13px", fontWeight: 900, color: "#ea580c" }}>
          {t("receipt.step4Val", { daily: dailyCost.toLocaleString() })}
        </span>
      </div>

      <div style={{ marginTop: "6px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <small style={{ fontSize: "9px", color: "#a8a29e" }}>
          {t("legal.cardDiscountNotice")}
        </small>
        <button
          onClick={handleDownloadQuote}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            fontSize: "11px",
            color: "#a25530",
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
