import { useState } from "react";
import { Gift, Lock } from "lucide-react";
import { AdminDiscountSettings } from "./AdminDiscountSettings";
import { AdminIntegrationSettings } from "./AdminIntegrationSettings";

type SubTab = "discount" | "integration";

export function AdminCustomerSettingsTab() {
  const [subTab, setSubTab] = useState<SubTab>("discount");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div style={{ display: "flex", gap: "8px", borderBottom: "1px solid #e5e7eb", paddingBottom: "8px" }}>
        <button
          type="button"
          onClick={() => setSubTab("discount")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            padding: "8px 14px",
            borderRadius: "6px",
            border: "none",
            background: subTab === "discount" ? "#fdf8f5" : "transparent",
            color: subTab === "discount" ? "#8a644c" : "#6b7280",
            fontWeight: subTab === "discount" ? 700 : 500,
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          <Gift size={15} /> 결합할인 & 제휴카드 (CMS)
        </button>
        <button
          type="button"
          onClick={() => setSubTab("integration")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            padding: "8px 14px",
            borderRadius: "6px",
            border: "none",
            background: subTab === "integration" ? "#fdf8f5" : "transparent",
            color: subTab === "integration" ? "#8a644c" : "#6b7280",
            fontWeight: subTab === "integration" ? 700 : 500,
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          <Lock size={15} /> 알림톡 & SMS API 연동 (최고관리자)
        </button>
      </div>

      {subTab === "discount" && <AdminDiscountSettings />}
      {subTab === "integration" && <AdminIntegrationSettings />}
    </div>
  );
}
