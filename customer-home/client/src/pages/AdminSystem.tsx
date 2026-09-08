import React, { useState, useEffect } from "react";
import { Sliders, RefreshCw, Layers, Shield, Lock, Check, Loader2 } from "lucide-react";
import AdminShell from "./AdminShell";
import { ScaleThresholdsCard } from "@/components/admin/ScaleThresholdsCard";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/useI18n";

function RetentionCard({ isPresident }: { isPresident: boolean }) {
  const { t } = useI18n();
  const intakeTrpc = (trpc as any).intake;
  const query = intakeTrpc?.getSensitiveRetentionDays?.useQuery ? intakeTrpc.getSensitiveRetentionDays.useQuery() : { data: { days: 60 }, refetch: () => {} };
  const updateMut = intakeTrpc?.updateSensitiveRetentionDays?.useMutation ? intakeTrpc.updateSensitiveRetentionDays.useMutation() : { mutateAsync: async () => {} };
  const [days, setDays] = useState<number>(60);
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (query.data?.days) setDays(query.data.days); }, [query.data?.days]);

  const handleSave = async () => {
    if (days < 30 || days > 90) return toast.error(t("systemConfig.retentionRangeError"));
    setSaving(true);
    try {
      await updateMut.mutateAsync({ days });
      toast.success(t("systemConfig.retentionSaved"));
      query.refetch();
    } catch (err: any) { toast.error(err?.message || t("systemConfig.retentionSaveFailed")); } finally { setSaving(false); }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-6 space-y-3">
      <div className="flex items-center gap-2">
        <Shield className="h-5 w-5 text-amber-400" /><h3 className="text-sm font-bold text-slate-200">{t("systemConfig.sensitiveRetentionTitle")}</h3>
      </div>
      <p className="text-xs text-slate-400">{t("systemConfig.sensitiveRetentionDesc")}</p>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <input type="number" min={30} max={90} value={days} disabled={!isPresident || saving} onChange={(e) => setDays(Number(e.target.value))} className="w-24 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-100 disabled:opacity-50" />
          <span className="text-xs text-slate-300">{t("systemConfig.retentionDaysUnit")}</span>
        </div>
        {isPresident && (
          <button type="button" onClick={handleSave} disabled={saving || days < 30 || days > 90} className="rounded-lg bg-amber-600 hover:bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50 transition-colors" style={{ backgroundColor: "var(--admin-warning-text)", color: "#ffffff" }}>
            {saving ? t("systemConfig.retentionSaving") : t("systemConfig.retentionSave")}
          </button>
        )}
      </div>
      {!isPresident && <p className="text-[11px] text-slate-500">{t("systemConfig.retentionPresidentOnly")}</p>}
    </div>
  );
}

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
    <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-6">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <Sliders className="h-4 w-4 text-cyan-400" /><span>{t("systemConfig.title")}</span>
          </h3>
          <p className="text-xs text-slate-400">{t("systemConfig.subtitle")}</p>
        </div>
        <button type="submit" disabled={saveMut.isPending} className="flex items-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50" style={{ backgroundColor: "var(--admin-accent-text)", color: "#ffffff" }}>
          {saveMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : savedSuccess ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : null}
          <span>{savedSuccess ? t("systemConfig.saved") : t("systemConfig.saveBtn")}</span>
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs text-slate-400">{t("systemConfig.emergencySlaLabel")}</label>
          <input type="number" value={emergencySla} onChange={(e) => setEmergencySla(Number(e.target.value))} min={5} max={120} className="w-full rounded-xl border border-slate-800 bg-slate-950/70 p-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">{t("systemConfig.normalSlaLabel")}</label>
          <input type="number" value={normalSla} onChange={(e) => setNormalSla(Number(e.target.value))} min={30} max={1440} className="w-full rounded-xl border border-slate-800 bg-slate-950/70 p-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4 border-t border-slate-800/80 pt-3">
        <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
          <input type="checkbox" checked={autoAssignEnabled} onChange={(e) => setAutoAssignEnabled(e.target.checked)} className="rounded border-slate-700 bg-slate-900 text-cyan-500" />
          <span>{t("systemConfig.autoAssignToggle")}</span>
        </label>
        <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
          <input type="checkbox" checked={onlyOnDuty} onChange={(e) => setOnlyOnDuty(e.target.checked)} className="rounded border-slate-700 bg-slate-900 text-cyan-500" />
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
      <div className="space-y-6 max-w-5xl mx-auto p-4 md:p-6 text-slate-100 font-sans">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-cyan-400">OPERATIONS & INFRASTRUCTURE</div>
            <h1 className="text-xl font-extrabold text-slate-100 sm:text-2xl flex items-center gap-2">
              <Sliders className="h-6 w-6 text-cyan-400" /><span>시스템 운영 설정</span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">상담 SLA 기준, 자동 배정 정책, 리마인드 주기 및 SEO 정적 셸 설정을 관리합니다.</p>
          </div>
        </header>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-6 space-y-2">
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-200">외부 API · 연동 키 관리 안내</h3>
          </div>
          <p className="text-xs text-slate-400">외부 API·연동 키는 개발자 기능 제어 센터에서 관리합니다.</p>
          {isPresident ? (
            <a href="/admin/developer-console" className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400 hover:text-cyan-300 underline pt-1">
              개발자 기능 제어 센터 바로가기 &rarr;
            </a>
          ) : (
            <p className="text-[11px] text-slate-500">(접근 권한이 있는 관리자만 설정할 수 있습니다)</p>
          )}
        </div>

        <RetentionCard isPresident={isPresident} />
        <ScaleThresholdsCard isPresident={isPresident} />

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div>
            <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-cyan-400" /><span>{t("systemConfig.staticShellTitle", { defaultValue: "SEO 정적 셸 스냅샷" })}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">{t("systemConfig.staticShellDesc", { defaultValue: "카테고리별 요금 및 FAQ 정보를 정적 HTML 셸로 내보냅니다." })}</p>
          </div>
          <button type="button" onClick={handleRefreshSnapshot} disabled={snapshotLoading} className="flex items-center gap-1.5 rounded-lg bg-cyan-600/90 hover:bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50 transition-colors" style={{ backgroundColor: "var(--admin-accent-text)", color: "#ffffff" }}>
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
