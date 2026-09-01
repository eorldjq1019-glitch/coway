import { useState } from "react";
import { ShieldCheck, ShieldAlert, Power, Sliders, AlertOctagon, CheckCircle2, Lock, Unlock, RefreshCw } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import AdminShell from "./AdminShell";
import { AdminApiKeyPanel } from "@/components/admin/AdminApiKeyPanel";
import { AdminLlmUsagePanel } from "@/components/admin/AdminLlmUsagePanel";
import "./AdminDeveloperConsole.css";

export default function AdminDeveloperConsole() {
  const utils = trpc.useUtils();
  const listQuery = trpc.featureFlags.listAll.useQuery();
  const toggleMutation = trpc.featureFlags.toggle.useMutation({
    onSuccess: (data) => {
      utils.featureFlags.invalidate();
      toast.success(`[${data.flag.name}] 상태가 ${data.flag.isEnabled ? "활성화(ON)" : "잠금(OFF)"}되었습니다.`);
    },
    onError: (err) => {
      toast.error(err.message || "기능 상태 변경 실패");
    },
  });

  const flags = listQuery.data || [];
  const emergencyFlag = flags.find((f) => f.key === "emergency_killswitch");
  const isEmergencyActive = emergencyFlag?.isEnabled ?? false;

  const handleToggle = (key: string, currentVal: boolean) => {
    toggleMutation.mutate({
      key,
      isEnabled: !currentVal,
    });
  };

  return (
    <AdminShell
      title="개발자 기능 제어 센터"
      eyebrow="DEVELOPER KILL-SWITCH CONSOLE"
    >
      <div className="dev-console-shell">
        {/* 상단: 비상 셧다운 긴급 제어 배너 */}
        <section className={`dev-emergency-banner ${isEmergencyActive ? "active" : ""}`}>
          <div className="emergency-icon-wrap">
            <AlertOctagon size={28} />
          </div>
          <div className="emergency-info">
            <h3>🚨 전사 비상 셧다운 킬스위치 (Emergency Master Switch)</h3>
            <p>
              {isEmergencyActive
                ? "현재 전사 비상 점검 모드가 발동 중입니다. 외부 고객 유입이 전면 차단되었습니다."
                : "긴급 보안 위협이나 인프라 점검 시 전사 외부 서비스를 원클릭으로 일괄 차단합니다."}
            </p>
          </div>
          <button
            className={`emergency-toggle-btn ${isEmergencyActive ? "is-kill" : ""}`}
            disabled={toggleMutation.isPending}
            onClick={() => handleToggle("emergency_killswitch", isEmergencyActive)}
          >
            <Power size={16} />
            {isEmergencyActive ? "비상 모드 해제 (원상 복구)" : "전사 긴급 셧다운 실행"}
          </button>
        </section>

        {/* API 키 관리 (Write-Only) 섹션 */}
        <AdminApiKeyPanel />

        {/* LLM 사용량 계기판 섹션 */}
        <AdminLlmUsagePanel />

        {/* 메인: 8대 핵심 기능 모듈 제어 그리드 */}
        <div className="dev-grid-header">
          <div>
            <h2>핵심 기능 모듈 잠금/활성화 상태 ({flags.length}개)</h2>
            <p>스위치를 토글하면 즉시 전 시스템에 실시간 무중단(Zero-Downtime) 적용됩니다.</p>
          </div>
          <button className="dev-refresh-btn" onClick={() => listQuery.refetch()}>
            <RefreshCw size={14} className={listQuery.isFetching ? "spin" : ""} /> 새로고침
          </button>
        </div>

        <div className="dev-features-grid">
          {flags
            .filter((f) => f.key !== "emergency_killswitch")
            .map((flag) => {
              const isEffectiveOn = isEmergencyActive ? false : flag.isEnabled;
              return (
                <div key={flag.key} className={`dev-feature-card ${isEffectiveOn ? "is-on" : "is-off"}`}>
                  <div className="card-top-row">
                    <span className="card-category-badge">{flag.category}</span>
                    <span className={`card-status-badge ${isEffectiveOn ? "live" : "locked"}`}>
                      {isEffectiveOn ? <Unlock size={11} /> : <Lock size={11} />}
                      {isEffectiveOn ? "LIVE (정상)" : "LOCKED (잠금)"}
                    </span>
                  </div>

                  <div className="card-content">
                    <h4>{flag.name}</h4>
                    <p>{flag.description}</p>
                  </div>

                  <div className="card-bottom-row">
                    <span className="scope-tag">{flag.targetScope}</span>
                    <button
                      className={`dev-switch-btn ${flag.isEnabled ? "on" : "off"}`}
                      disabled={toggleMutation.isPending || isEmergencyActive}
                      onClick={() => handleToggle(flag.key, flag.isEnabled)}
                    >
                      <span className="switch-knob" />
                      <span className="switch-text">{flag.isEnabled ? "ON" : "OFF"}</span>
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </AdminShell>
  );
}
