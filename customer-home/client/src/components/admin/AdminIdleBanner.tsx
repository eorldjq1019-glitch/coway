import React from "react";
import { PauseCircle, RefreshCw } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";

export interface AdminIdleBannerProps {
  onResume?: () => void;
}

export function AdminIdleBanner({ onResume }: AdminIdleBannerProps) {
  const { t } = useI18n();

  return (
    <div
      role="status"
      aria-live="polite"
      onClick={onResume}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "10px 16px",
        marginBottom: "16px",
        borderRadius: "8px",
        background: "rgba(245, 158, 11, 0.15)",
        border: "1px solid var(--admin-warning-border, #f59e0b)",
        color: "var(--admin-warning-text, #d97706)",
        fontSize: "12px",
        fontWeight: 600,
        cursor: "pointer",
        userSelect: "none",
        boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <PauseCircle size={16} />
        <span>{t("admin.idleBanner")}</span>
      </div>
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "4px",
          fontSize: "11px",
          padding: "2px 8px",
          borderRadius: "4px",
          background: "var(--admin-card, rgba(0,0,0,0.2))",
        }}
      >
        <RefreshCw size={11} /> {t("admin.idleBanner.resume")}
      </span>
    </div>
  );
}
