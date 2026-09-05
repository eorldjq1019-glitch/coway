import React, { useState } from "react";
import { Sliders, RefreshCw, Layers } from "lucide-react";
import AdminShell from "./AdminShell";
import { SystemConfigForm } from "@/components/admin/SystemConfigForm";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/useI18n";

export function AdminSystem() {
  const { t } = useI18n();
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const exportSnapshotMut = trpc.systemConfigs.exportStaticSnapshot.useMutation();

  const handleRefreshSnapshot = async () => {
    setSnapshotLoading(true);
    try {
      await exportSnapshotMut.mutateAsync();
      toast.success(t("systemConfig.staticShellRefreshed", { defaultValue: "정적 셸 스냅샷이 갱신되었습니다." }));
    } catch (err: any) {
      toast.error(err?.message || t("systemConfig.staticShellFailed", { defaultValue: "정적 셸 스냅샷 갱신 실패" }));
    } finally {
      setSnapshotLoading(false);
    }
  };

  return (
    <AdminShell eyebrow="SYSTEM CONFIG" title="시스템 설정">
      <div className="space-y-6 max-w-5xl mx-auto p-4 md:p-6 text-slate-100 font-sans">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-cyan-400">
              OPERATIONS & INFRASTRUCTURE
            </div>
            <h1 className="text-xl font-extrabold text-slate-100 sm:text-2xl flex items-center gap-2">
              <Sliders className="h-6 w-6 text-cyan-400" />
              <span>시스템 운영 설정</span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              상담 SLA 기준, 자동 배정 정책, 리마인드 주기 및 SEO 정적 셸 설정을 관리합니다.
            </p>
          </div>
        </header>

        {/* SEO 정적 셸 스냅샷 갱신 카드 */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div>
            <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-cyan-400" />
              <span>{t("systemConfig.staticShellTitle", { defaultValue: "SEO 정적 셸 스냅샷" })}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              {t("systemConfig.staticShellDesc", { defaultValue: "카테고리별 요금 및 FAQ 정보를 정적 HTML 셸로 내보냅니다." })}
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefreshSnapshot}
            disabled={snapshotLoading}
            className="flex items-center gap-1.5 rounded-lg bg-cyan-600/90 hover:bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50 transition-colors"
          >
            <RefreshCw size={14} className={snapshotLoading ? "animate-spin" : ""} />
            <span>{t("systemConfig.refreshStaticShellButton", { defaultValue: "정적 셸 스냅샷 갱신" })}</span>
          </button>
        </div>

        {/* 코어 시스템 설정 폼 */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 sm:p-6">
          <SystemConfigForm />
        </div>
      </div>
    </AdminShell>
  );
}

export default AdminSystem;
