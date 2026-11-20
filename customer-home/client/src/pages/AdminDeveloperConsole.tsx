import { useState } from "react";
import { Power, AlertOctagon, Lock, Unlock, RefreshCw, MessageSquare, ArrowRight } from "lucide-react";
import { Link, Redirect } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { ConfirmActionDialog } from "@/components/admin/ConfirmActionDialog";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";
import { adminPath } from "@/lib/adminPath";
import {
  formatFlagCategory,
  formatFlagScope,
  formatFlagStatus,
  formatFlagSwitch,
} from "@/lib/featureFlagLabels";
import "./AdminDeveloperConsole.css";
import { FLAG_WIRING_LABEL, flagWiringOf, isEmergencyExempt, type FlagWiring } from "../../../shared/featureFlagWiring";

const WIRING_COLOR: Record<FlagWiring, string> = {
  server: "var(--admin-success-text)",
  menu: "var(--admin-warning-text)",
  client: "var(--admin-accent-text)",
  none: "var(--admin-text-muted)",
};

export function DeveloperKillswitchCard() {
  const utils = trpc.useUtils();
  const listQuery = trpc.featureFlags.listAll.useQuery();
  const [confirmOpen, setConfirmOpen] = useState(false);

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

  const handleConfirmToggle = () => {
    toggleMutation.mutate({ key: "emergency_killswitch", isEnabled: !isEmergencyActive });
    setConfirmOpen(false);
  };

  const dialogProps = isEmergencyActive ? { ...CONFIRM_TEXT.devEmergencyOff, danger: false } : { ...CONFIRM_TEXT.devEmergencyOn, danger: true };

  return (
    <>
      <section className={`dev-emergency-banner ${isEmergencyActive ? "active" : ""}`}>
        <div className="emergency-icon-wrap"><AlertOctagon size={28} /></div>
        <div className="emergency-info">
          <h3>🚨 전사 비상 셧다운 킬스위치 (Emergency Master Switch)</h3>
          <p>{isEmergencyActive ? "현재 전사 비상 점검 모드가 발동 중입니다." : "누르면 고객 사이트와 관리자 화면 전체에 '점검 중입니다'가 뜨고 모든 서버 요청이 멈춥니다(상담 접수 포함). 개발자 계정만 들어와서 해제할 수 있습니다. 반영까지 최대 1분."}</p>
        </div>
        <button className={`emergency-toggle-btn ${isEmergencyActive ? "is-kill" : ""}`} disabled={toggleMutation.isPending} onClick={() => setConfirmOpen(true)}>
          <Power size={16} /> {isEmergencyActive ? "비상 모드 해제" : "전사 긴급 셧다운"}
        </button>
      </section>

      <ConfirmActionDialog
        open={confirmOpen}
        onOpenChange={(open) => { if (!open) setConfirmOpen(false); }}
        title={dialogProps.title}
        description={dialogProps.description}
        confirmLabel={dialogProps.confirmLabel}
        cancelLabel={CONFIRM_TEXT.cancel}
        danger={dialogProps.danger}
        pending={toggleMutation.isPending}
        onConfirm={handleConfirmToggle}
      />
    </>
  );
}

export function DeveloperFeaturesControl() {
  const utils = trpc.useUtils();
  const listQuery = trpc.featureFlags.listAll.useQuery();
  const [pendingToggle, setPendingToggle] = useState<{ key: string; currentVal: boolean } | null>(null);

  const toggleMutation = trpc.featureFlags.toggle.useMutation({
    onSuccess: (data) => {
      utils.featureFlags.invalidate();
      toast.success(`[${data.flag.name}] 상태가 ${data.flag.isEnabled ? "활성화(ON)" : "잠금(OFF)"}되었습니다.`);
    },
    onError: (err) => toast.error(err.message || "기능 상태 변경 실패"),
  });

  const flags = listQuery.data || [];
  const isEmergencyActive = flags.find((f) => f.key === "emergency_killswitch")?.isEnabled ?? false;

  const handleConfirmToggle = () => {
    if (!pendingToggle) return;
    toggleMutation.mutate({ key: pendingToggle.key, isEnabled: !pendingToggle.currentVal });
    setPendingToggle(null);
  };

  const turningOn = pendingToggle ? !pendingToggle.currentVal : false;
  const dialogProps = turningOn ? { ...CONFIRM_TEXT.devFlagOn, danger: false } : { ...CONFIRM_TEXT.devFlagOff, danger: false };

  return (
    <div className="space-y-4">
      {flags.find((f) => f.key === "ai_callcenter")?.isEnabled !== false && (
        <div className="flex items-center justify-between rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-[color-mix(in_srgb,var(--admin-accent)_15%,transparent)] p-2 text-[var(--admin-accent-text)]">
              <MessageSquare size={18} />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[var(--admin-text-main)]">AI 콜센터 시뮬레이터 (데모)</h4>
              <p className="text-xs text-[var(--admin-text-muted)]">가상 고객 음성 응대 및 상담 시나리오 시뮬레이터를 독립 실행합니다.</p>
            </div>
          </div>
          <Link href={adminPath("/callcenter")} className="flex items-center gap-1.5 rounded-lg bg-[var(--admin-card-border)] hover:bg-[var(--admin-hover-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--admin-text-main)] transition-colors">
            체험하기 <ArrowRight size={14} />
          </Link>
        </div>
      )}

      <div className="dev-grid-header">
        <div>
          <h2>핵심 기능 모듈 제어 ({flags.length}개)</h2>
          <p>스위치를 바꾸면 서버는 30초 안에 반영됩니다. 열려 있는 화면은 새로고침하거나 탭으로 돌아올 때 바뀝니다(그대로 두면 최대 5분).</p>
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
                  <span className="card-category-badge">{formatFlagCategory(flag.category)}</span>
                  <span className="card-status-badge" style={{ fontSize: "11px", fontWeight: 700, color: WIRING_COLOR[flagWiringOf(flag.key)], padding: "2px 6px" }}>
                    {FLAG_WIRING_LABEL[flagWiringOf(flag.key)]}
                  </span>
                </div>
                <span className={`card-status-badge ${isEffectiveOn ? "live" : "locked"}`}>
                  {isEffectiveOn ? <Unlock size={11} /> : <Lock size={11} />} {formatFlagStatus(isEffectiveOn ? "LIVE" : "LOCKED")}
                </span>
              </div>
              <div className="card-content">
                <h4>{flag.name}</h4><p>{flag.description}</p>
              </div>
              <div className="card-bottom-row">
                <span className="scope-tag">{formatFlagScope(flag.targetScope)}</span>
                <button className={`dev-switch-btn ${flag.isEnabled ? "on" : "off"}`} disabled={toggleMutation.isPending || isEmergencyActive} onClick={() => setPendingToggle({ key: flag.key, currentVal: flag.isEnabled })}>
                  <span className="switch-knob" /><span className="switch-text">{formatFlagSwitch(flag.isEnabled)}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {pendingToggle && (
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
    </div>
  );
}

export default function AdminDeveloperConsole() {
  return <Redirect to={adminPath("/developer/home")} replace />;
}
