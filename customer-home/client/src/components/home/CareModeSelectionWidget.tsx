import React from "react";
import { PackageCheck, ShieldCheck, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { isSingleHousehold, getCareModeRecommendation } from "@/lib/careModeSelectionCalc";

export type CareMode = "self" | "visit";

interface CareModeSelectionWidgetProps {
  careMode: CareMode;
  onSelectCareMode: (mode: CareMode) => void;
  householdType?: string;
}

export function CareModeSelectionWidget({
  careMode,
  onSelectCareMode,
  householdType,
}: CareModeSelectionWidgetProps) {
  const { t } = useI18n();
  const effectiveHouseholdType = householdType ?? t("household.single");
  const isSingle = isSingleHousehold(effectiveHouseholdType);

  return (
    <div
      style={{
        background: "var(--card)",
        border: "1.5px solid var(--border)",
        borderRadius: "12px",
        padding: "14px 16px",
        marginTop: "12px",
        marginBottom: "12px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "10px",
        }}
      >
        <span
          style={{
            fontSize: "13px",
            fontWeight: 800,
            color: "var(--foreground)",
            display: "flex",
            alignItems: "center",
            gap: "5px",
          }}
        >
          <Sparkles size={15} color="var(--primary)" /> {t("careMode.title")}
        </span>
        <span
          style={{
            fontSize: "10px",
            color: "var(--primary)",
            background: "var(--muted)",
            padding: "2px 8px",
            borderRadius: "12px",
            fontWeight: 700,
          }}
        >
          {isSingle ? t("careMode.recSelf") : t("careMode.recVisit")}
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
        {/* 원터치 자가관리형 */}
        <button
          type="button"
          onClick={() => onSelectCareMode("self")}
          style={{
            border: careMode === "self" ? "2px solid var(--primary)" : "1px solid var(--border)",
            background: careMode === "self" ? "var(--muted)" : "var(--card)",
            borderRadius: "10px",
            padding: "12px 10px",
            textAlign: "left",
            cursor: "pointer",
            transition: "all 0.2s ease",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
            <PackageCheck size={16} color={careMode === "self" ? "var(--primary)" : "var(--muted-foreground)"} />
            <strong style={{ fontSize: "12px", color: careMode === "self" ? "var(--primary)" : "var(--foreground)" }}>
              {t("careMode.selfTitle")}
            </strong>
          </div>
          <p style={{ fontSize: "10px", color: "var(--primary)", fontWeight: 700, margin: "0 0 2px" }}>
            {t("careMode.selfDiscount")}
          </p>
          <p style={{ fontSize: "9px", color: "var(--muted-foreground)", margin: 0, lineHeight: 1.4 }}>
            {t("careMode.selfDesc")}
          </p>
        </button>

        {/* 전문가 방문형 */}
        <button
          type="button"
          onClick={() => onSelectCareMode("visit")}
          style={{
            border: careMode === "visit" ? "2px solid var(--primary)" : "1px solid var(--border)",
            background: careMode === "visit" ? "var(--muted)" : "var(--card)",
            borderRadius: "10px",
            padding: "12px 10px",
            textAlign: "left",
            cursor: "pointer",
            transition: "all 0.2s ease",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
            <ShieldCheck size={16} color={careMode === "visit" ? "var(--primary)" : "var(--muted-foreground)"} />
            <strong style={{ fontSize: "12px", color: careMode === "visit" ? "var(--primary)" : "var(--foreground)" }}>
              {t("careMode.visitTitle")}
            </strong>
          </div>
          <p style={{ fontSize: "10px", color: "var(--primary)", fontWeight: 700, margin: "0 0 2px" }}>
            {t("careMode.visitPeriod")}
          </p>
          <p style={{ fontSize: "9px", color: "var(--muted-foreground)", margin: 0, lineHeight: 1.4 }}>
            {t("careMode.visitDesc")}
          </p>
        </button>
      </div>
    </div>
  );
}
