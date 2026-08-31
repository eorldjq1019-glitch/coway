import React from "react";
import { CreditCard, Sparkles, ReceiptText } from "lucide-react";

import { computeEstimateReceipt } from "@/lib/estimateReceiptCalc";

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
  const CARD_DISCOUNT = 15000;
  const { netMonthly, dailyCost } = computeEstimateReceipt(totalMonthlyFee, CARD_DISCOUNT);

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
          <ReceiptText size={14} color="#a25530" /> 4단 투명 렌탈 영수증 (한국 특화)
        </span>
        <span style={{ fontSize: "11px", color: "#8c796d" }}>{selectedCount}개 제품 선택</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", color: "#78716c" }}>
          <span>1. 코웨이 정규 월 렌탈료 ({term})</span>
          <span style={{ textDecoration: "line-through" }}>월 {totalMonthlyFee.toLocaleString()}원</span>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", color: "#059669", fontWeight: 600 }}>
          <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <CreditCard size={12} /> 2. 제휴카드 전월 실적(30만) 할인
          </span>
          <span>-{CARD_DISCOUNT.toLocaleString()}원/월</span>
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
            3. 최종 예상 실납부액
          </span>
          <span style={{ fontSize: "18px", fontWeight: 900, color: "#a25530" }}>
            월 {netMonthly.toLocaleString()}원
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
          <Sparkles size={13} color="#ea580c" /> 4. 하루 체감 환산가
        </span>
        <span style={{ fontSize: "13px", fontWeight: 900, color: "#ea580c" }}>
          하루 약 {dailyCost.toLocaleString()}원 (커피 1/8잔!)
        </span>
      </div>
      <small style={{ fontSize: "9px", color: "#a8a29e", display: "block", marginTop: "4px" }}>
        ※ 제휴카드 발급 및 전월 30만원 결제 조건 충족 시 청구할인 기준 예시입니다.
      </small>
    </div>
  );
}
