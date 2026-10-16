import { useState } from "react";
import { Power, AlertOctagon, Lock, Unlock, RefreshCw } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import AdminShell from "./AdminShell";
import { AdminApiKeyPanel } from "@/components/admin/AdminApiKeyPanel";
import { AdminSmsIntegrationPanel } from "@/components/admin/AdminSmsIntegrationPanel";
import { AdminAligoPanel } from "@/components/admin/AdminAligoPanel";
import { AdminLlmUsagePanel } from "@/components/admin/AdminLlmUsagePanel";
import { AdminHomeVideoPanel } from "@/components/admin/AdminHomeVideoPanel";
import { AdminSeoPanel } from "@/components/admin/AdminSeoPanel";
import { ConfirmActionDialog } from "@/components/admin/ConfirmActionDialog";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";
import "./AdminDeveloperConsole.css";
import { FLAG_WIRING_LABEL, flagWiringOf, isEmergencyExempt, type FlagWiring } from "../../../shared/featureFlagWiring";

const WIRING_COLOR: Record<FlagWiring, string> = {
  server: "var(--admin-success-text)",
  menu: "var(--admin-warning-text)",
  client: "var(--admin-accent-text)",
  none: "var(--admin-text-muted)",
};

interface PendingToggle {
  key: string;
  currentVal: boolean;
}

export default function AdminDeveloperConsole() {
  const utils = trpc.useUtils();
  const listQuery = trpc.featureFlags.listAll.useQuery();
  const [pendingToggle, setPendingToggle] = useState<PendingToggle | null>(null);

  const toggleMutation = trpc.featureFlags.toggle.useMutation({
    onSuccess: (data) => {
      utils.featureFlags.invalidate();
      toast.success(`[${data.flag.name}] 상태가 ${data.flag.isEnabled ? "활성화(ON)" : "잠금(OFF)"}되었습니다.`);
    },
    onError: (err) => toast.error(err.message || "기능 상태 변경 실패"),
  });

  const flags = listQuery.data || [];
  const emergencyFlag = flags.find((f) => f.key === "emergency_killswitch");
  const isEmergencyActive = emergencyFlag?.isEnabled ?? false;

  const handleToggle = (key: string, currentVal: boolean) => {
    setPendingToggle({ key, currentVal });
  };

  const handleConfirmToggle = () => {
    if (!pendingToggle) return;
    toggleMutation.mutate({ key: pendingToggle.key, isEnabled: !pendingToggle.currentVal });
    setPendingToggle(null);
  };

  const isEmergencyKey = pendingToggle?.key === "emergency_killswitch";
  const turningOn = pendingToggle ? !pendingToggle.currentVal : false;
  const dialogProps = pendingToggle
    ? isEmergencyKey
      ? turningOn
        ? { ...CONFIRM_TEXT.devEmergencyOn, danger: true }
        : { ...CONFIRM_TEXT.devEmergencyOff, danger: false }
      : turningOn
      ? { ...CONFIRM_TEXT.devFlagOn, danger: false }
      : { ...CONFIRM_TEXT.devFlagOff, danger: false }
    : null;

  return (
    <AdminShell title="개발자 기능 제어 센터" eyebrow="DEVELOPER KILL-SWITCH CONSOLE">
      <div className="dev-console-shell">
        <section className={`dev-emergency-banner ${isEmergencyActive ? "active" : ""}`}>
          <div className="emergency-icon-wrap"><AlertOctagon size={28} /></div>
          <div className="emergency-info">
            <h3>🚨 전사 비상 셧다운 킬스위치 (Emergency Master Switch)</h3>
            <p>{isEmergencyActive ? "현재 전사 비상 점검 모드가 발동 중입니다." : "긴급 보안 위협 시 관리자 메뉴 노출 및 데이터 내보내기를 일괄 차단합니다. (고객 인입은 미차단)"}</p>
          </div>
          <button className={`emergency-toggle-btn ${isEmergencyActive ? "is-kill" : ""}`} disabled={toggleMutation.isPending} onClick={() => handleToggle("emergency_killswitch", isEmergencyActive)}>
            <Power size={16} /> {isEmergencyActive ? "비상 모드 해제" : "전사 긴급 셧다운"}
          </button>
        </section>

        <AdminApiKeyPanel />
        <AdminSmsIntegrationPanel />
        <AdminAligoPanel />
        <AdminLlmUsagePanel />
        <AdminHomeVideoPanel />
        <AdminSeoPanel />

        <div className="dev-grid-header">
          <div>
            <h2>핵심 기능 모듈 제어 ({flags.length}개)</h2>
            <p>스위치를 토글하면 최대 5분 내 반영됩니다. (서버 캐시 30초, 화면 폴링 5분)</p>
          </div>
          <button className="dev-refresh-btn" onClick={() => listQuery.refetch()}>
            <RefreshCw size={14} className={listQuery.isFetching ? "spin" : ""} /> 새로고침
          </button>
        </div>

        <div className="dev-features-grid">
          {flags.filter((f) => f.key !== "emergency_killswitch").map((flag) => {
            const isEffectiveOn = isEmergencyActive && !isEmergencyExempt(flag.key) ? false : flag.isEnabled;
            return (
              <div key={flag.key} className={`dev-feature-card ${isEffectiveOn ? "is-on" : "is-off"}`}>
                <div className="card-top-row">
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span className="card-category-badge">{flag.category}</span>
                    <span
                      className="card-status-badge"
                      style={{
                        fontSize: "11px",
                        fontWeight: 700,
                        color: WIRING_COLOR[flagWiringOf(flag.key)],
                        padding: "2px 6px",
                      }}
                    >
                      {FLAG_WIRING_LABEL[flagWiringOf(flag.key)]}
                    </span>
                  </div>
                  <span className={`card-status-badge ${isEffectiveOn ? "live" : "locked"}`}>
                    {isEffectiveOn ? <Unlock size={11} /> : <Lock size={11} />} {isEffectiveOn ? "LIVE" : "LOCKED"}
                  </span>
                </div>
                <div className="card-content">
                  <h4>{flag.name}</h4><p>{flag.description}</p>
                </div>
                <div className="card-bottom-row">
                  <span className="scope-tag">{flag.targetScope}</span>
                  <button className={`dev-switch-btn ${flag.isEnabled ? "on" : "off"}`} disabled={toggleMutation.isPending || isEmergencyActive} onClick={() => handleToggle(flag.key, flag.isEnabled)}>
                    <span className="switch-knob" /><span className="switch-text">{flag.isEnabled ? "ON" : "OFF"}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {dialogProps && (
        <ConfirmActionDialog
          open={Boolean(pendingToggle)}
          onOpenChange={(open) => { if (!open) setPendingToggle(null); }}
          title={dialogProps.title}
          description={dialogProps.description}
          confirmLabel={dialogProps.confirmLabel}
          cancelLabel={CONFIRM_TEXT.cancel}
          danger={dialogProps.danger}
          pending={toggleMutation.isPending}
          onConfirm={handleConfirmToggle}
        />
      )}
    </AdminShell>
  );
}
