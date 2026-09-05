import React from "react";
import { CheckCircle2, Clock, FileSignature, Truck, ShieldCheck, AlertCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { getNextBusinessDay } from "@/lib/hqIntakeCopy";

interface PortalHqStatusProps {
  leadStage?: string;
}

const HQ_STEPS = [
  {
    key: "submitted-to-hq",
    icon: Clock,
    titleKey: "hqStatus.step1Title",
    descKey: "hqStatus.step1Desc",
    actionKey: "hqStatus.step1Action",
  },
  {
    key: "hq-review",
    icon: ShieldCheck,
    titleKey: "hqStatus.step2Title",
    descKey: "hqStatus.step2Desc",
    actionKey: "hqStatus.step2Action",
  },
  {
    key: "contract-sent",
    icon: FileSignature,
    titleKey: "hqStatus.step3Title",
    descKey: "hqStatus.step3Desc",
    actionKey: "hqStatus.step3Action",
  },
  {
    key: "install-scheduled",
    icon: Truck,
    titleKey: "hqStatus.step4Title",
    descKey: "hqStatus.step4Desc",
    actionKey: "hqStatus.step4Action",
  },
  {
    key: "installed",
    icon: CheckCircle2,
    titleKey: "hqStatus.step5Title",
    descKey: "hqStatus.step5Desc",
    actionKey: "hqStatus.step5Action",
  },
];

export function PortalHqStatus({ leadStage = "new" }: PortalHqStatusProps) {
  const { t } = useI18n();
  const nextBusinessDay = getNextBusinessDay();

  const currentIdx = HQ_STEPS.findIndex((s) => s.key === leadStage);
  const isHqStageActive = currentIdx >= 0;

  if (!isHqStageActive && leadStage !== "won" && leadStage !== "installation_review") {
    return null;
  }

  const activeIndex = currentIdx >= 0 ? currentIdx : 0;

  return (
    <div
      style={{
        padding: "20px",
        borderRadius: "16px",
        backgroundColor: "#fff",
        border: "1px solid #e2e8f0",
        boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
        <h3 style={{ fontSize: "16px", fontWeight: 700, color: "#0f172a", margin: 0 }}>
          {t("hqStatus.title")}
        </h3>
        <span
          style={{
            fontSize: "12px",
            fontWeight: 600,
            padding: "4px 8px",
            borderRadius: "6px",
            backgroundColor: "#eff6ff",
            color: "#1d4ed8",
          }}
        >
          {t(HQ_STEPS[activeIndex]?.titleKey || "hqStatus.step1Title")}
        </span>
      </div>

      {/* 단계별 타임라인 */}
      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {HQ_STEPS.map((step, idx) => {
          const isDone = idx < activeIndex;
          const isCurrent = idx === activeIndex;
          const Icon = step.icon;

          return (
            <div
              key={step.key}
              style={{
                display: "flex",
                gap: "12px",
                alignItems: "flex-start",
                opacity: isDone || isCurrent ? 1 : 0.45,
              }}
            >
              <div
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: isCurrent ? "#0284c7" : isDone ? "#10b981" : "#e2e8f0",
                  color: "#fff",
                  flexShrink: 0,
                }}
              >
                <Icon size={16} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: "14px", fontWeight: isCurrent ? 700 : 600, color: isCurrent ? "#0284c7" : "#1e293b" }}>
                  {t(step.titleKey)}
                </div>
                <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                  {t(step.descKey)}
                </div>
                {isCurrent && (
                  <div
                    style={{
                      marginTop: "6px",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      backgroundColor: "#f0f9ff",
                      border: "1px solid #bae6fd",
                      fontSize: "12px",
                      color: "#0369a1",
                      fontWeight: 600,
                    }}
                  >
                    👉 {t(step.actionKey)}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 투명 고지 문구 및 16시 익영업일 안내 */}
      <div
        style={{
          marginTop: "20px",
          padding: "12px",
          borderRadius: "10px",
          backgroundColor: "#f8fafc",
          border: "1px solid #e2e8f0",
          fontSize: "11px",
          color: "#64748b",
          lineHeight: 1.5,
          display: "flex",
          flexDirection: "column",
          gap: "8px",
        }}
      >
        <div style={{ display: "flex", gap: "8px", alignItems: "center", color: "#0369a1", fontWeight: 600 }}>
          <Clock size={15} style={{ flexShrink: 0 }} />
          <span>
            {t("hqStatus.nextBusinessDay")} ({nextBusinessDay.getMonth() + 1}/{nextBusinessDay.getDate()})
          </span>
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "flex-start" }}>
          <AlertCircle size={15} color="#94a3b8" style={{ flexShrink: 0, marginTop: "2px" }} />
          <span>{t("hqStatus.honestNotice")}</span>
        </div>
      </div>
    </div>
  );
}
