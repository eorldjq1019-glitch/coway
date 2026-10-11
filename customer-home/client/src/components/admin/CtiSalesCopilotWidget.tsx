import React, { useState } from "react";
import { Sparkles, MessageSquare, Copy } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { renderSalesCopy, ObjectionTab, ObjectionScriptItem } from "@/lib/ctiSalesCopilotCalc";

interface CtiSalesCopilotWidgetProps {
  onInsertNote?: (text: string) => void;
}

export function CtiSalesCopilotWidget({ onInsertNote }: CtiSalesCopilotWidgetProps) {
  const [activeTab, setActiveTab] = useState<ObjectionTab>("price");

  const configQuery = trpc.systemConfigs?.listAgentSafe?.useQuery ? trpc.systemConfigs.listAgentSafe.useQuery() : ({ data: null } as any);
  const pricingQuery = trpc.pricingRules?.get?.useQuery ? trpc.pricingRules.get.useQuery() : ({ data: null } as any);

  const salesCopy = (configQuery.data as any)?.find((c: any) => c.key === "salesCopy")?.valueJson;
  const scripts = salesCopy?.objectionScripts;
  const currentRaw: ObjectionScriptItem | undefined = scripts?.[activeTab];

  const pricing = pricingQuery.data
    ? {
        monthlyFee: (pricingQuery.data as any).defaultMonthlyFee ?? (pricingQuery.data as any).monthlyFee,
        dailyFee: (pricingQuery.data as any).defaultDailyFee ?? (pricingQuery.data as any).dailyFee,
      }
    : null;

  const current = currentRaw
    ? {
        title: currentRaw.title || "",
        script: renderSalesCopy(currentRaw.script || "", pricing),
        point: currentRaw.point || "",
      }
    : null;

  const handleCopyScript = () => {
    if (!current?.script) return;
    navigator.clipboard.writeText(current.script);
    if (onInsertNote) onInsertNote(`[상담화법 적용: ${current.title}] `);
    toast.success("세일즈 스크립트가 복사되었습니다.");
  };

  return (
    <div
      style={{
        background: "var(--admin-card)",
        border: "1.5px solid var(--admin-warning-soft)",
        borderRadius: "10px",
        padding: "10px 12px",
        marginTop: "10px",
        marginBottom: "10px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--admin-warning-text)", display: "flex", alignItems: "center", gap: "4px" }}>
          <Sparkles size={13} color="var(--admin-warning-text)" /> AI 실시간 반론 극복 코파일럿
        </span>
        <span style={{ fontSize: "9px", color: "var(--admin-warning-text)", background: "var(--admin-warning-soft)", padding: "1px 6px", borderRadius: "10px", fontWeight: 700 }}>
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
              border: activeTab === tab ? "1px solid var(--admin-warning-text)" : "1px solid var(--admin-card-border)",
              background: activeTab === tab ? "var(--admin-warning-soft)" : "var(--admin-bg)",
              color: activeTab === tab ? "var(--admin-warning-text)" : "var(--admin-text-muted)",
              cursor: "pointer",
            }}
          >
            {tab === "price" ? "💰가격" : tab === "term" ? "⏳약정" : tab === "family" ? "👨‍👩‍👧상의" : "🧼관리"}
          </button>
        ))}
      </div>

      <div style={{ background: "var(--admin-bg)", border: "1px solid #ffedd5", borderRadius: "6px", padding: "8px 10px", fontSize: "11px" }}>
        {current ? (
          <>
            <div style={{ color: "var(--admin-warning-text)", fontWeight: 700, marginBottom: "3px", display: "flex", alignItems: "center", gap: "4px" }}>
              <MessageSquare size={11} /> 킬러 스크립트:
            </div>
            <p style={{ color: "var(--admin-text-main)", margin: "0 0 6px", lineHeight: 1.4, fontWeight: 500 }}>
              "{current.script}"
            </p>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px dashed var(--admin-warning-soft)", paddingTop: "5px" }}>
              <span style={{ fontSize: "9px", color: "var(--admin-success-text)", fontWeight: 700 }}>🎯 {current.point}</span>
              <button
                type="button"
                onClick={handleCopyScript}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "var(--admin-warning-text)",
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
          </>
        ) : (
          <div style={{ color: "var(--admin-text-muted)", textAlign: "center", padding: "6px 0", fontSize: "10px" }}>
            설정된 세일즈 화법 문안이 없습니다. (시스템 설정에서 등록)
          </div>
        )}
      </div>
    </div>
  );
}
