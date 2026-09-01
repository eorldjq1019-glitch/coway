import React, { useState } from "react";
import { ShieldAlert, ShieldCheck, Info } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { computePenalty } from "@/lib/penaltySimulationCalc";

interface PenaltySimulationWidgetProps {
  totalMonthlyFee: number;
  termMonths?: number;
}

export function PenaltySimulationWidget({
  totalMonthlyFee,
  termMonths = 36,
}: PenaltySimulationWidgetProps) {
  const { t } = useI18n();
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
          <ShieldAlert size={14} color="#f59e0b" /> {t("dialog.penalty.simulatorTitle")}
        </span>
        <span style={{ fontSize: "10px", color: "#6b7280" }}>{t("dialog.penalty.termBasis", { term: termMonths })}</span>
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
          <span>{t("dialog.penalty.usedMonths", { used: usedMonths, term: termMonths })}</span>
          <span style={{ color: usedMonths >= termMonths ? "#059669" : "#dc2626", fontWeight: 700 }}>
            {usedMonths >= termMonths
              ? t("dialog.penalty.zeroPenalty")
              : t("dialog.penalty.estimatedPenalty", { penalty: estimatedPenalty.toLocaleString() })}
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
          <span>{t("dialog.penalty.month1")}</span>
          <span>{t("dialog.penalty.monthHalf", { month: Math.floor(termMonths / 2) })}</span>
          <span>{t("dialog.penalty.monthMaturity", { term: termMonths })}</span>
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
            ? t("legal.penalty.noticeMaturity")
            : t("legal.penalty.notice", { term: termMonths })}
        </span>
      </div>
    </div>
  );
}
