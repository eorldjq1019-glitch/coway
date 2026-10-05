import React, { useState } from "react";
import { Lock, X, AlertCircle, Copy, Check, ExternalLink, Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";

export const HqReportExportButton: React.FC = () => {
  const { t } = useI18n();
  const meQuery = trpc.admin?.me?.useQuery ? trpc.admin.me.useQuery() : null;
  const userRole = meQuery?.data?.role;

  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [exportResult, setExportResult] = useState<{ url: string; password: string; count: number } | null>(null);

  const exportMutation = trpc.hqReportExport?.create?.useMutation
    ? trpc.hqReportExport.create.useMutation({
        onSuccess: (data: any) => { setExportResult(data); setError(null); },
        onError: (err: any) => setError(err.message || "오류가 발생했습니다"),
      })
    : null;

  // RBAC: manager and agent accounts must not see this button (HOTFIX15-C)
  if (userRole === "manager" || userRole === "agent") return null;

  const isRoleAuthorized = userRole === "president" || userRole === "super_admin";
  const isAvailable = Boolean(exportMutation && isRoleAuthorized);
  const buttonTitle = !isRoleAuthorized
    ? "권한 확인이 필요합니다"
    : !exportMutation
    ? "본사 보고서 생성 기능을 사용할 수 없습니다"
    : undefined;

  const handleExport = () => {
    if (!exportMutation) return;
    setError(null);
    if (!reason.trim() || reason.trim().length < 5) {
      setError(t("admin.inbox.hqExportReason", { defaultValue: "내보내기 사유를 5자 이상 입력하세요" }));
      return;
    }
    exportMutation.mutate({
      from: (from || undefined) as unknown as string,
      to: (to || undefined) as unknown as string,
      reason: reason.trim(),
    });
  };

  const handleClose = () => {
    setOpen(false); setExportResult(null); setError(null); setReason(""); setCopied(false);
  };

  const copyPassword = async () => {
    if (!exportResult?.password) return;
    try {
      await navigator.clipboard.writeText(exportResult.password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <>
      <button
        data-testid="hq-report-export-btn"
        onClick={() => { if (isAvailable) setOpen(true); }}
        disabled={!isAvailable}
        title={buttonTitle}
        className="flex items-center gap-1.5 rounded-lg border border-[var(--admin-warning-border)] bg-[var(--admin-warning-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--admin-warning-text)] transition-colors hover:border-[var(--admin-warning-border)] hover:bg-[var(--admin-warning-soft)] disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Lock className="h-3.5 w-3.5 text-[var(--admin-warning-text)]" />
        <span>{t("admin.inbox.hqExportBtn")}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
              <div className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-[var(--admin-warning-text)]" />
                <h3 className="text-base font-bold text-[var(--admin-text-main)]">{t("admin.inbox.hqExportTitle")}</h3>
              </div>
              <button onClick={handleClose} className="rounded p-1 text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"><X className="h-4 w-4" /></button>
            </div>

            {!exportResult ? (
              <div className="space-y-3 text-xs">
                <p className="text-[var(--admin-text-muted)]">{t("admin.inbox.hqExportDesc")}</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block font-medium text-[var(--admin-text-muted)]">{t("admin.inbox.hqExportFrom")}</label>
                    <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-full rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1.5 text-[var(--admin-text-main)] focus:border-[var(--admin-warning)] focus:outline-none" />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[var(--admin-text-muted)]">{t("admin.inbox.hqExportTo")}</label>
                    <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-full rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1.5 text-[var(--admin-text-main)] focus:border-[var(--admin-warning)] focus:outline-none" />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[var(--admin-text-muted)]">{t("admin.inbox.hqExportReason")}</label>
                  <input type="text" value={reason} placeholder={t("admin.inbox.hqExportReasonPlaceholder")} onChange={(e) => setReason(e.target.value)} className="w-full rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1.5 text-[var(--admin-text-main)] focus:border-[var(--admin-warning)] focus:outline-none" />
                </div>
                <div className="rounded-lg border border-[var(--admin-warning-border)] bg-[var(--admin-warning-soft)] p-2.5 text-[11px] text-[var(--admin-warning-text)] leading-relaxed">
                  {t("admin.inbox.hqExportWarning")}
                </div>
                {error && (
                  <div className="flex items-center gap-1.5 text-[var(--admin-danger)] text-xs">
                    <AlertCircle className="h-4 w-4 shrink-0" /><span>{error}</span>
                  </div>
                )}
                <div className="mt-4 flex justify-end gap-2 border-t border-[var(--admin-card-border)] pt-3">
                  <button type="button" onClick={handleClose} className="rounded-lg border border-[var(--admin-card-border)] px-3 py-1.5 text-xs text-[var(--admin-text-muted)] hover:bg-[var(--admin-accent-glow)]">
                    {t("admin.inbox.hqExportCancel")}
                  </button>
                  <button type="button" disabled={!exportMutation || exportMutation.isPending} title={!exportMutation ? "기능을 사용할 수 없습니다" : undefined} onClick={handleExport} className="flex items-center gap-1.5 rounded-lg bg-[var(--admin-warning)] px-3.5 py-1.5 text-xs font-semibold text-[var(--admin-text-main)] transition-colors hover:opacity-90 disabled:opacity-50">
                    {exportMutation?.isPending ? (<><Loader2 className="h-3.5 w-3.5 animate-spin" /><span>{t("admin.inbox.hqExportGenerating")}</span></>) : (<span>{t("admin.inbox.hqExportExecute")}</span>)}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="rounded-lg border border-[var(--admin-success-border)] bg-[var(--admin-success-soft)] p-3 text-[var(--admin-success-text)]">
                  <p className="font-semibold">{t("admin.inbox.hqExportResultTitle")}</p>
                  <p className="mt-1 text-[var(--admin-text-muted)]">{t("admin.inbox.hqExportCount", { count: exportResult.count })}</p>
                </div>
                <p className="text-[var(--admin-text-muted)] leading-relaxed">{t("admin.inbox.hqExportResultDesc")}</p>
                <div className="rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-3">
                  <span className="mb-1 block text-[11px] font-medium text-[var(--admin-text-muted)]">{t("admin.inbox.hqExportPassword")}</span>
                  <div className="flex items-center justify-between gap-2">
                    <code className="select-all font-mono text-sm font-bold tracking-wider text-[var(--admin-warning-text)]">{exportResult.password}</code>
                    <button type="button" onClick={copyPassword} className="flex items-center gap-1 rounded bg-[var(--admin-card-border)] px-2 py-1 text-xs text-[var(--admin-text-main)] hover:bg-[var(--admin-accent-glow)]">
                      {copied ? <Check className="h-3.5 w-3.5 text-[var(--admin-success)]" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copied ? t("admin.inbox.hqExportCopied") : t("admin.inbox.hqExportCopy")}</span>
                    </button>
                  </div>
                </div>
                <div className="flex justify-between items-center border-t border-[var(--admin-card-border)] pt-3">
                  <button type="button" onClick={handleClose} className="rounded-lg border border-[var(--admin-card-border)] px-3 py-1.5 text-xs text-[var(--admin-text-muted)] hover:bg-[var(--admin-accent-glow)]">{t("admin.inbox.hqExportClose")}</button>
                  <a href={exportResult.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-lg bg-[var(--admin-success)] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:opacity-90">
                    <ExternalLink className="h-3.5 w-3.5" /><span>{t("admin.inbox.hqExportDownload")}</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
export default HqReportExportButton;
