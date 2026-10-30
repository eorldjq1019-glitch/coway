import React, { useState, useEffect } from "react";
import { Sliders, Check, Loader2, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import AdminShell from "./AdminShell";
import { AdminIntakeSchemaEditor } from "@/components/admin/AdminIntakeSchemaEditor";
import { AdminSalesCopyEditor } from "@/components/admin/AdminSalesCopyEditor";
import { adminPath } from "@/lib/adminPath";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/useI18n";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";

export function SystemOperationsForm() {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const configsQuery = trpc.systemConfigs.list.useQuery();
  const saveManyMut = trpc.systemConfigs.saveMany.useMutation();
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
      await saveManyMut.mutateAsync({
        entries: [
          { key: "sla", valueJson: { emergencySla, normalSla }, isSecret: 0 },
          { key: "autoAssign", valueJson: { enabled: autoAssignEnabled, onlyOnDuty, workStart, workEnd }, isSecret: 0 },
        ],
      });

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
        <button type="submit" disabled={saveManyMut.isPending || configsQuery.isLoading || configsQuery.isError} className="flex items-center gap-1.5 rounded-xl bg-[var(--admin-accent)] px-4 py-1.5 text-xs font-bold text-[var(--admin-on-accent)] hover:opacity-90 disabled:opacity-50">
          {saveManyMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : savedSuccess ? <Check className="h-3.5 w-3.5 text-[var(--admin-success)]" /> : null}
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
  const meQuery = trpc.admin.me.useQuery();
  const isPresident = meQuery.data?.role === "president" || meQuery.data?.role === "super_admin";

  return (
    <AdminShell eyebrow="SYSTEM CONFIG" title="고객 문구·운영 기준">
      <div className="space-y-6 max-w-5xl mx-auto p-4 md:p-6 text-[var(--admin-text-main)] font-sans">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--admin-card-border)] pb-4">
          <div>
            <h1 className="text-xl font-extrabold text-[var(--admin-text-main)] sm:text-2xl flex items-center gap-2">
              <Sliders className="h-6 w-6 text-[var(--admin-accent-text)]" /><span>고객 문구·운영 기준</span>
            </h1>
            <p className="text-xs text-[var(--admin-text-muted)] mt-1">고객 접수 양식, 상담 문안 및 공식 판매처 혜택 문구를 관리합니다.</p>
          </div>
        </header>

        {isPresident && <AdminIntakeSchemaEditor />}
        {isPresident && <AdminSalesCopyEditor isPresident={isPresident} />}
        <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[var(--admin-text-main)]">{STORE_SITE_TEXT.benefitsNoticeTitle}</h3>
            <Link
              href={adminPath("/store-site/home-editor")}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--admin-accent-text)] hover:underline"
            >
              {STORE_SITE_TEXT.benefitsNoticeLink} <ArrowRight size={14} />
            </Link>
          </div>
          <p className="text-xs text-[var(--admin-text-muted)]">
            {STORE_SITE_TEXT.benefitsNoticeDesc}
          </p>
        </div>
      </div>
    </AdminShell>
  );
}

export default AdminSystem;
