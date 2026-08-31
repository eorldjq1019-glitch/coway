import React, { useState } from "react";
import { ShieldAlert, ShieldCheck, Info } from "lucide-react";
import { computePenalty } from "@/lib/penaltySimulationCalc";

interface PenaltySimulationWidgetProps {
  totalMonthlyFee: number;
  termMonths?: number;
}

export function PenaltySimulationWidget({
  totalMonthlyFee,
  termMonths = 36,
}: PenaltySimulationWidgetProps) {
  const [usedMonths, setUsedMonths] = useState(12);
  const { estimatedPenalty } = computePenalty(totalMonthlyFee, termMonths, usedMonths);

  return (
    <div
      style={{
        background: "#ffffff",
        border: "1px solid #e5e7eb",
        borderRadius: "10px",
        padding: "12px 14px",
        marginBottom: "12px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "8px",
        }}
      >
        <span
          style={{
            fontSize: "12px",
            fontWeight: 700,
            color: "#374151",
            display: "flex",
            alignItems: "center",
            gap: "5px",
          }}
        >
          <ShieldAlert size={14} color="#f59e0b" /> 약정 기간별 위약금 소멸 시뮬레이터
        </span>
        <span style={{ fontSize: "10px", color: "#6b7280" }}>{termMonths}개월 약정 기준</span>
      </div>

      <div style={{ marginBottom: "10px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "11px",
            color: "#4b5563",
            marginBottom: "4px",
          }}
        >
          <span>사용 개월 수: <b>{usedMonths}개월</b> ({termMonths}개월 중)</span>
          <span style={{ color: usedMonths >= termMonths ? "#059669" : "#dc2626", fontWeight: 700 }}>
            {usedMonths >= termMonths
              ? "위약금 0원 (소유권 이전)"
              : `예상 위약금 약 ${estimatedPenalty.toLocaleString()}원`}
          </span>
        </div>

        <input
          type="range"
          min="1"
          max={termMonths}
          value={usedMonths}
          onChange={(e) => setUsedMonths(Number(e.target.value))}
          style={{
            width: "100%",
            accentColor: "#a25530",
            cursor: "pointer",
          }}
        />
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9px", color: "#9ca3af" }}>
          <span>1개월차</span>
          <span>{Math.floor(termMonths / 2)}개월차</span>
          <span>{termMonths}개월 만기</span>
        </div>
      </div>

      <div
        style={{
          background: usedMonths >= termMonths ? "#ecfdf5" : "#fffbeb",
          border: `1px solid ${usedMonths >= termMonths ? "#a7f3d0" : "#fef3c7"}`,
          borderRadius: "6px",
          padding: "6px 8px",
          display: "flex",
          alignItems: "center",
          gap: "6px",
          fontSize: "10px",
          color: usedMonths >= termMonths ? "#065f46" : "#92400e",
        }}
      >
        {usedMonths >= termMonths ? (
          <ShieldCheck size={14} color="#059669" />
        ) : (
          <Info size={14} color="#d97706" />
        )}
        <span>
          {usedMonths >= termMonths
            ? "약정 만기 시 위약금 없이 신제품 무상 교체 또는 소유권이 이전됩니다."
            : `의무사용기간 ${termMonths}개월 충족 시 위약금은 전액 소멸(0원)됩니다.`}
        </span>
      </div>
    </div>
  );
}
