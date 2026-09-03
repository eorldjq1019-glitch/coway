import React from "react";
import { Ruler, CheckCircle2, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";

interface KitchenSpaceScaleWidgetProps {
  productName?: string;
  widthCm?: number;
}

export function KitchenSpaceScaleWidget({
  productName,
  widthCm = 18,
}: KitchenSpaceScaleWidgetProps) {
  const { t } = useI18n();
  const displayName = productName ?? t("product.iconWaterPurifier2");
  return (
    <div
      style={{
        background: "linear-gradient(135deg, #f0fdf4 0%, #e0f2fe 100%)",
        border: "1.5px solid #86efac",
        borderRadius: "10px",
        padding: "10px 14px",
        marginTop: "8px",
        marginBottom: "10px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "6px",
        }}
      >
        <span
          style={{
            fontSize: "12px",
            fontWeight: 800,
            color: "#166534",
            display: "flex",
            alignItems: "center",
            gap: "5px",
          }}
        >
          <Ruler size={14} color="#15803d" /> {t("showroom.scale.title")}
        </span>
        <span style={{ fontSize: "11px", fontWeight: 800, color: "#0369a1" }}>
          {t("showroom.scale.widthBadge", { width: widthCm })}
        </span>
      </div>

      <div
        style={{
          background: "#ffffff",
          borderRadius: "8px",
          padding: "8px 10px",
          border: "1px solid #bbf7d0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          fontSize: "11px",
        }}
      >
        {/* 일반 도마 크기 (30cm) */}
        <div style={{ flex: 1, textAlign: "center", borderRight: "1px dashed #cbd5e1", paddingRight: "6px" }}>
          <span style={{ color: "#64748b", fontSize: "10px" }}>{t("showroom.scale.cuttingBoard")}</span>
          <div style={{ fontWeight: 700, color: "#334155" }}>30cm</div>
        </div>

        {/* 아이콘2 크기 (18cm) */}
        <div style={{ flex: 1, textAlign: "center" }}>
          <span style={{ color: "#059669", fontSize: "10px", fontWeight: 700 }}>
            {displayName}
          </span>
          <div style={{ fontWeight: 900, color: "#059669", fontSize: "13px" }}>
            {t("showroom.scale.ultraSlim", { width: widthCm })}
          </div>
        </div>

        <div style={{ flex: 1.2, fontSize: "10px", color: "#1e293b", fontWeight: 600 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "3px", color: "#15803d" }}>
            <CheckCircle2 size={12} /> {t("showroom.scale.spaceSpace100")}
          </div>
          <small style={{ color: "#64748b" }}>{t("showroom.scale.slimmerThanPhone")}</small>
        </div>
      </div>
    </div>
  );
}
