import React from "react";
import { AlertTriangle, Wrench } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";

interface FeatureGateProps {
  feature: string;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function FeatureGate({ feature, children, fallback }: FeatureGateProps) {
  const { t } = useI18n();
  const { isEnabled, getMessage, isLoading } = useFeatureFlags();

  if (isLoading) {
    return <>{children}</>;
  }

  if (!isEnabled(feature)) {
    if (fallback) return <>{fallback}</>;

    return (
      <div style={{
        padding: "36px 24px",
        margin: "20px auto",
        maxWidth: "540px",
        background: "rgba(7, 31, 24, 0.85)",
        border: "1px solid rgba(52, 211, 153, 0.25)",
        borderRadius: "16px",
        backdropFilter: "blur(16px)",
        textAlign: "center",
        color: "#f0fdf4",
        boxShadow: "0 14px 34px rgba(0,0,0,0.6)"
      }}>
        <div style={{
          width: "48px",
          height: "48px",
          borderRadius: "50%",
          background: "rgba(5, 150, 105, 0.2)",
          border: "1px solid #34d399",
          display: "grid",
          placeItems: "center",
          margin: "0 auto 16px",
          color: "#34d399"
        }}>
          <Wrench size={22} />
        </div>
        <h3 style={{ margin: "0 0 8px", fontSize: "16px", fontWeight: 800, color: "#fff" }}>
          {t("featureGate.maintenanceTitle")}
        </h3>
        <p style={{ margin: 0, fontSize: "12px", color: "#a7f3d0", lineHeight: 1.6 }}>
          {getMessage(feature)}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
