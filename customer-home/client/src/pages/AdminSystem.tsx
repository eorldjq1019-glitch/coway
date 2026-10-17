import React, { useState, useEffect } from "react";
import { Sliders, RefreshCw, Layers, Check, Loader2 } from "lucide-react";
import AdminShell from "./AdminShell";
import { ScaleThresholdsCard } from "@/components/admin/ScaleThresholdsCard";
import { AdminRetentionCard } from "@/components/admin/AdminRetentionCard";
import { AdminIntakeSchemaEditor } from "@/components/admin/AdminIntakeSchemaEditor";
import { AdminSalesCopyEditor } from "@/components/admin/AdminSalesCopyEditor";
import { AdminHomeBenefitsCard } from "@/components/admin/AdminHomeBenefitsCard";
import { AdminSiteVerificationCard } from "@/components/admin/AdminSiteVerificationCard";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/useI18n";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";

function SystemOperationsForm() {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const configsQuery = trpc.systemConfigs.list.useQuery();
  const saveMut = trpc.systemConfigs.save.useMutation();
  const [emergencySla, setEmergencySla] = useState(30);
  const [normalSla, setNormalSla] = useState(240);
  const [autoAssignEnabled, setAutoAssignEnabled] = useState(true);
  const [onlyOnDuty, setOnlyOnDuty] = useState(true);
  const [workStart, setWorkStart] = useState("09:00");
  const [workEnd, setWorkEnd] = useState("18:00");
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (!configsQuery.data) return;
    for (const cfg of configsQuery.data) {
      const v: any = cfg.valueJson || {};
      if (cfg.key === "sla") {
        if (v.emergencySla) setEmergencySla(v.emergencySla);
        if (v.normalSla) setNormalSla(v.normalSla);
      } else if (cfg.key === "autoAssign") {
        if (v.enabled !== undefined) setAutoAssignEnabled(v.enabled);
        if (v.onlyOnDuty !== undefined) setOnlyOnDuty(v.onlyOnDuty);
        if (v.workStart) setWorkStart(v.workStart);
        if (v.workEnd) setWorkEnd(v.workEnd);
      }
    }
  }, [configsQuery.data]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (configsQuery.isLoading || configsQuery.isError) return;
    try {
      await saveMut.mutateAsync({ key: "sla", valueJson: { emergencySla, normalSla }, isSecret: 0 });
      await saveMut.mutateAsync({ key: "autoAssign", valueJson: { enabled: autoAssignEnabled, onlyOnDuty, workStart, workEnd }, isSecret: 0 });
      utils.systemConfigs.invalidate();
      setSavedSuccess(true);
      toast.success("시스템 설정이 저장되었습니다.");
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) { toast.error(err?.message || "저장 실패"); }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-4 sm:p-6">
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--admin-text-main)]">
            <Sliders className="h-4 w-4 text-[var(--admin-accent-text)]" /><span>{t("systemConfig.title")}</span>
          </h3>
          <p className="text-xs text-[var(--admin-text-muted)]">{t("systemConfig.subtitle")}</p>
        </div>
        <button type="submit" disabled={saveMut.isPending || configsQuery.isLoading || configsQuery.isError} className="flex items-center gap-1.5 rounded-xl bg-[var(--admin-accent)] px-4 py-1.5 text-xs font-bold text-[var(--admin-on-accent)] hover:opacity-90 disabled:opacity-50">
          {saveMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : savedSuccess ? <Check className="h-3.5 w-3.5 text-[var(--admin-success)]" /> : null}
          <span>{savedSuccess ? t("systemConfig.saved") : t("systemConfig.saveBtn")}</span>
        </button>
      </div>
      {configsQuery.isError && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--admin-card-border)] p-3 text-xs text-[var(--admin-text-muted)]">
          <span>{ADMIN_STATE_TEXT.loadFailDesc}</span>
          <button type="button" onClick={() => configsQuery.refetch()} className="rounded-xl border border-[var(--admin-card-border)] px-3 py-1 text-xs font-bold text-[var(--admin-text-main)]">{ADMIN_STATE_TEXT.retry}</button>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs text-[var(--admin-text-muted)]">{t("systemConfig.emergencySlaLabel")}</label>
          <input type="number" value={emergencySla} onChange={(e) => setEmergencySla(Number(e.target.value))} min={5} max={120} className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_70%,transparent)] p-2 text-xs text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-[var(--admin-text-muted)]">{t("systemConfig.normalSlaLabel")}</label>
          <input type="number" value={normalSla} onChange={(e) => setNormalSla(Number(e.target.value))} min={30} max={1440} className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_70%,transparent)] p-2 text-xs text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none" />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-[var(--admin-card-border)] pt-3">
        <div>
          <label className="mb-1 block text-xs text-[var(--admin-text-muted)]">{t("systemConfig.workStartLabel")}</label>
          <input type="time" value={workStart} onChange={(e) => setWorkStart(e.target.value)} className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_70%,transparent)] p-2 text-xs text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-[var(--admin-text-muted)]">{t("systemConfig.workEndLabel")}</label>
          <input type="time" value={workEnd} onChange={(e) => setWorkEnd(e.target.value)} className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_70%,transparent)] p-2 text-xs text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4 border-t border-[var(--admin-card-border)] pt-3">
        <label className="flex items-center gap-1.5 text-xs text-[var(--admin-text-muted)] cursor-pointer">
          <input type="checkbox" checked={autoAssignEnabled} onChange={(e) => setAutoAssignEnabled(e.target.checked)} className="rounded border-[var(--admin-card-border)] bg-[var(--admin-card)] text-[var(--admin-accent)]" />
          <span>{t("systemConfig.autoAssignToggle")}</span>
        </label>
        <label className="flex items-center gap-1.5 text-xs text-[var(--admin-text-muted)] cursor-pointer">
          <input type="checkbox" checked={onlyOnDuty} onChange={(e) => setOnlyOnDuty(e.target.checked)} className="rounded border-[var(--admin-card-border)] bg-[var(--admin-card)] text-[var(--admin-accent)]" />
          <span>{t("systemConfig.onlyOnDutyToggle")}</span>
        </label>
      </div>
    </form>
  );
}

export function AdminSystem() {
  const { t } = useI18n();
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const meQuery = trpc.admin.me.useQuery();
  const isPresident = meQuery.data?.role === "president" || meQuery.data?.role === "super_admin";
  const exportSnapshotMut = trpc.systemConfigs.exportStaticSnapshot.useMutation();

  const hasRetentionProcedure = Boolean(
    (trpc as any).intake?.getSensitiveRetentionDays?.useQuery &&
    (trpc as any).intake?.updateSensitiveRetentionDays?.useMutation
  );

  const handleRefreshSnapshot = async () => {
    setSnapshotLoading(true);
    try {
      await exportSnapshotMut.mutateAsync();
      toast.success(t("systemConfig.staticShellRefreshed", { defaultValue: "정적 셸 스냅샷이 갱신되었습니다." }));
    } catch (err: any) {
      toast.error(err?.message || t("systemConfig.staticShellFailed", { defaultValue: "정적 셸 스냅샷 갱신 실패" }));
    } finally { setSnapshotLoading(false); }
  };

  return (
    <AdminShell eyebrow="SYSTEM CONFIG" title="시스템 설정">
      <div className="space-y-6 max-w-5xl mx-auto p-4 md:p-6 text-[var(--admin-text-main)] font-sans">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--admin-card-border)] pb-4">
          <div>
            <h1 className="text-xl font-extrabold text-[var(--admin-text-main)] sm:text-2xl flex items-center gap-2">
              <Sliders className="h-6 w-6 text-[var(--admin-accent-text)]" /><span>시스템 운영 설정</span>
            </h1>
            <p className="text-xs text-[var(--admin-text-muted)] mt-1">상담 SLA 기준, 자동 배정 정책, 리마인드 주기 및 SEO 정적 셸 설정을 관리합니다.</p>
          </div>
        </header>

        {hasRetentionProcedure && <AdminRetentionCard isPresident={isPresident} />}
        <ScaleThresholdsCard isPresident={isPresident} />
        {isPresident && <AdminIntakeSchemaEditor />}
        {isPresident && <AdminSalesCopyEditor isPresident={isPresident} />}
        <AdminHomeBenefitsCard isPresident={isPresident} />
        <AdminSiteVerificationCard isPresident={isPresident} />

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-4">
          <div>
            <h3 className="text-sm font-bold text-[var(--admin-text-main)] flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-[var(--admin-accent-text)]" /><span>{t("systemConfig.staticShellTitle", { defaultValue: "SEO 정적 셸 스냅샷" })}</span>
            </h3>
            <p className="text-xs text-[var(--admin-text-muted)] mt-1">{t("systemConfig.staticShellDesc", { defaultValue: "카테고리별 요금 및 FAQ 정보를 정적 HTML 셸로 내보냅니다." })}</p>
          </div>
          <button type="button" onClick={handleRefreshSnapshot} disabled={snapshotLoading} className="flex items-center gap-1.5 rounded-lg bg-[var(--admin-accent)] hover:opacity-90 px-3.5 py-2 text-xs font-semibold text-[var(--admin-on-accent)] disabled:opacity-50 transition-colors">
            <RefreshCw size={14} className={snapshotLoading ? "animate-spin" : ""} />
            <span>{t("systemConfig.refreshStaticShellButton", { defaultValue: "정적 셸 스냅샷 갱신" })}</span>
          </button>
        </div>

        <SystemOperationsForm />
      </div>
    </AdminShell>
  );
}

export default AdminSystem;
