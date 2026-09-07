import React, { useState, useEffect } from "react";
import { Sliders, RefreshCw, Layers, Shield } from "lucide-react";
import AdminShell from "./AdminShell";
import { SystemConfigForm } from "@/components/admin/SystemConfigForm";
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
    } catch (err: any) {
      toast.error(err?.message || t("systemConfig.retentionSaveFailed"));
    } finally { setSaving(false); }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-6 space-y-3">
      <div className="flex items-center gap-2">
        <Shield className="h-5 w-5 text-amber-400" />
        <h3 className="text-sm font-bold text-slate-200">{t("systemConfig.sensitiveRetentionTitle")}</h3>
      </div>
      <p className="text-xs text-slate-400">{t("systemConfig.sensitiveRetentionDesc")}</p>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <input type="number" min={30} max={90} value={days} disabled={!isPresident || saving} onChange={(e) => setDays(Number(e.target.value))} className="w-24 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-100 disabled:opacity-50" />
          <span className="text-xs text-slate-300">{t("systemConfig.retentionDaysUnit")}</span>
        </div>
        {isPresident && (
          <button type="button" onClick={handleSave} disabled={saving || days < 30 || days > 90} className="rounded-lg bg-amber-600 hover:bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50 transition-colors">
            {saving ? t("systemConfig.retentionSaving") : t("systemConfig.retentionSave")}
          </button>
        )}
      </div>
      {!isPresident && <p className="text-[11px] text-slate-500">{t("systemConfig.retentionPresidentOnly")}</p>}
    </div>
  );
}

function SalesCopyCard({ isPresident }: { isPresident: boolean }) {
  const { t } = useI18n();
  const configsTrpc = (trpc as any).systemConfigs;
  const listQuery = configsTrpc?.list?.useQuery ? configsTrpc.list.useQuery() : { data: [], refetch: () => {} };
  const saveMut = configsTrpc?.save?.useMutation ? configsTrpc.save.useMutation() : { mutateAsync: async () => {} };
  const [corePitch, setCorePitch] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const found = listQuery.data?.find((c: any) => c.key === "salesCopy")?.valueJson as Record<string, any> | undefined;
    if (found?.corePitch) setCorePitch(found.corePitch);
  }, [listQuery.data]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const existing = listQuery.data?.find((c: any) => c.key === "salesCopy")?.valueJson || {};
      await saveMut.mutateAsync({ key: "salesCopy", valueJson: { ...existing, corePitch } });
      toast.success(t("systemConfig.salesCopySaved", { defaultValue: "세일즈 문안이 저장되었습니다." }));
      listQuery.refetch();
    } catch (err: any) {
      toast.error(err?.message || "문안 저장 실패");
    } finally { setSaving(false); }
  };

  if (!isPresident) return null;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-6 space-y-3">
      <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
        <span>📢 {t("systemConfig.salesCopyTitle", { defaultValue: "세일즈 문안 관리" })}</span>
      </h3>
      <textarea value={corePitch} onChange={(e) => setCorePitch(e.target.value)} placeholder="고객 반론 대응 핵심 멘트 ({monthlyFee}, {dailyFee} 지원)" rows={2} className="w-full rounded-lg border border-slate-700 bg-slate-800 p-2 text-xs text-slate-100" />
      <button type="button" onClick={handleSave} disabled={saving} className="rounded-lg bg-cyan-600 hover:bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
        {saving ? "저장 중..." : "세일즈 문안 저장"}
      </button>
    </div>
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

        <RetentionCard isPresident={isPresident} />
        <SalesCopyCard isPresident={isPresident} />
        <ScaleThresholdsCard isPresident={isPresident} />

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div>
            <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-cyan-400" />
              <span>{t("systemConfig.staticShellTitle", { defaultValue: "SEO 정적 셸 스냅샷" })}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">{t("systemConfig.staticShellDesc", { defaultValue: "카테고리별 요금 및 FAQ 정보를 정적 HTML 셸로 내보냅니다." })}</p>
          </div>
          <button type="button" onClick={handleRefreshSnapshot} disabled={snapshotLoading} className="flex items-center gap-1.5 rounded-lg bg-cyan-600/90 hover:bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50 transition-colors">
            <RefreshCw size={14} className={snapshotLoading ? "animate-spin" : ""} />
            <span>{t("systemConfig.refreshStaticShellButton", { defaultValue: "정적 셸 스냅샷 갱신" })}</span>
          </button>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 sm:p-6"><SystemConfigForm /></div>
      </div>
    </AdminShell>
  );
}

export default AdminSystem;
