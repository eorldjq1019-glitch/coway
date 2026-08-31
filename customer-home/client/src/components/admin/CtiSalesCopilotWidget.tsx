import React, { useState } from "react";
import { Sparkles, MessageSquare, Copy } from "lucide-react";
import { toast } from "sonner";
import { getObjectionScript, ObjectionTab } from "@/lib/ctiSalesCopilotCalc";

interface CtiSalesCopilotWidgetProps {
  onInsertNote?: (text: string) => void;
}

export function CtiSalesCopilotWidget({ onInsertNote }: CtiSalesCopilotWidgetProps) {
  const [activeTab, setActiveTab] = useState<ObjectionTab>("price");
  const current = getObjectionScript(activeTab);

  const handleCopyScript = () => {
    navigator.clipboard.writeText(current.script);
    if (onInsertNote) onInsertNote(`[상담화법 적용: ${current.title}] `);
    toast.success("세일즈 스크립트가 복사되었습니다.");
  };

  return (
    <div
      style={{
        background: "#ffffff",
        border: "1.5px solid #fed7aa",
        borderRadius: "10px",
        padding: "10px 12px",
        marginTop: "10px",
        marginBottom: "10px",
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
            fontSize: "11px",
            fontWeight: 800,
            color: "#c2410c",
            display: "flex",
            alignItems: "center",
            gap: "4px",
          }}
        >
          <Sparkles size={13} color="#ea580c" /> AI 실시간 반론 극복 코파일럿
        </span>
        <span style={{ fontSize: "9px", color: "#9a3412", background: "#ffedd5", padding: "1px 6px", borderRadius: "10px", fontWeight: 700 }}>
          0.3초 치트시트
        </span>
      </div>

      <div style={{ display: "flex", gap: "4px", marginBottom: "8px" }}>
        {(["price", "term", "family", "care"] as ObjectionTab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            style={{
              flex: 1,
              padding: "4px 2px",
              fontSize: "10px",
              fontWeight: activeTab === tab ? 800 : 500,
              borderRadius: "6px",
              border: activeTab === tab ? "1px solid #ea580c" : "1px solid #e5e7eb",
              background: activeTab === tab ? "#fff7ed" : "#f9fafb",
              color: activeTab === tab ? "#c2410c" : "#6b7280",
              cursor: "pointer",
            }}
          >
            {tab === "price" ? "💰가격" : tab === "term" ? "⏳약정" : tab === "family" ? "👨‍👩‍👧상의" : "🧼관리"}
          </button>
        ))}
      </div>

      <div
        style={{
          background: "#fffaf5",
          border: "1px solid #ffedd5",
          borderRadius: "6px",
          padding: "8px 10px",
          fontSize: "11px",
        }}
      >
        <div style={{ color: "#9a3412", fontWeight: 700, marginBottom: "3px", display: "flex", alignItems: "center", gap: "4px" }}>
          <MessageSquare size={11} /> 킬러 스크립트:
        </div>
        <p style={{ color: "#1f2937", margin: "0 0 6px", lineHeight: 1.4, fontWeight: 500 }}>
          "{current.script}"
        </p>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px dashed #fed7aa", paddingTop: "5px" }}>
          <span style={{ fontSize: "9px", color: "#059669", fontWeight: 700 }}>🎯 {current.point}</span>
          <button
            type="button"
            onClick={handleCopyScript}
            style={{
              border: "none",
              background: "transparent",
              color: "#ea580c",
              fontSize: "10px",
              fontWeight: 700,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "2px",
            }}
          >
            <Copy size={11} /> 멘트 복사
          </button>
        </div>
      </div>
    </div>
  );
}
