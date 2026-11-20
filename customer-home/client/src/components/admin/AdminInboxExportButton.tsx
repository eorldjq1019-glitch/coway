import React, { useState } from "react";
import { FileSpreadsheet, Download, X, AlertCircle, Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { toast } from "sonner";
import { ConfirmActionDialog } from "./ConfirmActionDialog";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";
import { printCsvAsPdf } from "@/lib/printCsvAsPdf";
import { useFlag } from "@/contexts/FlagContext";

export interface AdminInboxExportButtonProps { source?: "partner"; }
const inputCls = "w-full rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1.5 text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none";

const AdminInboxExportButtonInner: React.FC<AdminInboxExportButtonProps> = ({ source }) => {
  const { t } = useI18n(), meQuery = trpc.admin.me.useQuery(), userRole = meQuery.data?.role ?? "";
  const [open, setOpen] = useState(false), [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false), [format, setFormat] = useState<"csv" | "pdf">("csv");
  const [form, setForm] = useState({ from: "", to: "", status: "all", reason: "", includeContact: false });

  const exportMutation = trpc.consultationsExport.exportCsv.useMutation({
    onSuccess: (data: any) => {
      if (data.truncated) toast.warning(t("admin.inbox.exportTruncatedWarning"));
      const csv = data.csv || data.csvContent || "";
      if (format === "pdf") {
        const title = source === "partner" ? t("admin.inbox.exportPdfTitlePartner") : t("admin.inbox.exportPdfTitle");
        const subtitle = form.from || form.to ? `${t("admin.inbox.exportPeriod")}: ${form.from || "-"} ~ ${form.to || "-"}` : undefined;
        printCsvAsPdf({ title, csvText: csv, subtitle });
      } else {
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const a = Object.assign(document.createElement("a"), {
          href: URL.createObjectURL(blob),
          download: data.fileName || (source === "partner" ? "partner_leads.csv" : "consultations.csv"),
        });
        a.click();
        URL.revokeObjectURL(a.href);
      }
      setOpen(false); setError(null);
    },
    onError: (err: any) => setError(err.message || t("admin.inbox.exportError")),
  });

  if (userRole !== "president" && userRole !== "super_admin") return null;

  const doExport = () => {
    exportMutation.mutate({
      from: form.from || undefined, to: form.to || undefined,
      status: form.status === "all" ? undefined : form.status,
      includeContact: form.includeContact, reason: form.reason.trim(), source,
    });
  };

  const handleDownload = () => {
    setError(null);
    if (!form.reason.trim() || form.reason.trim().length < 5) { setError(t("admin.inbox.exportReasonRequired")); return; }
    if (form.includeContact) { setConfirmOpen(true); return; }
    doExport();
  };

  const isPartner = source === "partner";
  const btnText = isPartner ? t("admin.inbox.partnerExportCsv") : t("admin.inbox.exportCsv");
  const modalTitle = isPartner ? t("admin.inbox.partnerExportModalTitle") : t("admin.inbox.exportModalTitle");
  const modalDesc = isPartner ? t("admin.inbox.partnerExportModalDesc") : t("admin.inbox.exportModalDesc");
  const statusLabel = isPartner ? t("admin.inbox.partnerExportStatus") : t("admin.inbox.exportStatus");
  const includeContactLabel = isPartner ? t("admin.inbox.partnerExportIncludeContact") : t("admin.inbox.exportIncludeContact");
  const statusOptions = isPartner
    ? [["all", "admin.inbox.partnerStatusAll"], ["applying", "admin.inbox.partnerStatusApplying"], ["approved", "admin.inbox.partnerStatusApproved"], ["rejected", "admin.inbox.partnerStatusRejected"]]
    : [["all", "admin.inbox.statusAll"], ["new", "admin.inbox.statusNew"], ["in_progress", "admin.inbox.statusInProgress"], ["submitted-to-hq", "admin.inbox.statusHq"], ["completed", "admin.inbox.statusCompleted"], ["cancelled", "admin.inbox.statusCancelled"]];
  const confirmTexts = isPartner ? CONFIRM_TEXT.partnerContactCsv : CONFIRM_TEXT.inboxContactCsv;

  return (
    <>
      <button data-testid="admin-inbox-export-btn" onClick={() => setOpen(true)} className="whitespace-nowrap flex items-center gap-1.5 rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-3 py-1.5 text-xs font-semibold text-[var(--admin-text-main)] transition-colors hover:border-[var(--admin-accent)] hover:bg-[var(--admin-accent-glow)] hover:text-[var(--admin-accent-text)]">
        <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
        <span>{btnText}</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 shadow-md">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-[var(--admin-accent-text)]" />
                <h3 className="text-base font-bold text-[var(--admin-text-main)]">{modalTitle}</h3>
              </div>
              <button onClick={() => setOpen(false)} className="rounded p-1 text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"><X className="h-4 w-4" /></button>
            </div>
            <p className="mb-4 text-xs text-[var(--admin-text-muted)]">{modalDesc}</p>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-[var(--admin-text-muted)]">{t("admin.inbox.exportFormat")}</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-1.5 cursor-pointer text-[var(--admin-text-main)]">
                    <input type="radio" name="exportFormat" value="csv" checked={format === "csv"} onChange={() => setFormat("csv")} className="text-[var(--admin-accent)]" />
                    <span>{t("admin.inbox.exportFormatCsv")}</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer text-[var(--admin-text-main)]">
                    <input type="radio" name="exportFormat" value="pdf" checked={format === "pdf"} onChange={() => setFormat("pdf")} className="text-[var(--admin-accent)]" />
                    <span>{t("admin.inbox.exportFormatPdf")}</span>
                  </label>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-medium text-[var(--admin-text-muted)]">{t("admin.inbox.exportFrom")}</label>
                  <input type="date" value={form.from} onChange={(e) => setForm((p) => ({ ...p, from: e.target.value }))} className={inputCls} />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[var(--admin-text-muted)]">{t("admin.inbox.exportTo")}</label>
                  <input type="date" value={form.to} onChange={(e) => setForm((p) => ({ ...p, to: e.target.value }))} className={inputCls} />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--admin-text-muted)]">{statusLabel}</label>
                <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))} className={inputCls}>
                  {statusOptions.map(([val, k]) => (<option key={val} value={val}>{t(k)}</option>))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--admin-text-muted)]">{t("admin.inbox.exportReason")}</label>
                <input type="text" value={form.reason} placeholder={t("admin.inbox.exportReasonPlaceholder")} onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))} className={inputCls} />
              </div>
              <div className="rounded-lg border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-3">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.includeContact} onChange={(e) => setForm((p) => ({ ...p, includeContact: e.target.checked }))} className="mt-0.5 rounded border-[var(--admin-card-border)] text-[var(--admin-accent)] focus:ring-[var(--admin-accent)]" />
                  <div>
                    <span className="font-semibold text-[var(--admin-text-main)]">{includeContactLabel}</span>
                    <p className="mt-0.5 text-[11px] text-[var(--admin-warning-text)]">{t("admin.inbox.unmaskWarning")}</p>
                  </div>
                </label>
              </div>
              {error && (<div className="flex items-center gap-1.5 text-[var(--admin-danger)] text-xs"><AlertCircle className="h-4 w-4 shrink-0" /><span>{error}</span></div>)}
            </div>
            <div className="mt-5 flex justify-end gap-2 border-t border-[var(--admin-card-border)] pt-3">
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-[var(--admin-card-border)] px-3 py-1.5 text-xs text-[var(--admin-text-muted)] hover:bg-[var(--admin-accent-glow)]">{t("admin.inbox.exportCancel")}</button>
              <button data-testid="admin-inbox-export-dialog-submit" type="button" disabled={exportMutation.isPending} onClick={handleDownload} className="flex items-center gap-1.5 rounded-lg bg-[var(--admin-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--admin-on-accent)] transition-colors hover:opacity-90 disabled:opacity-50">
                {exportMutation.isPending ? (<><Loader2 className="h-3.5 w-3.5 animate-spin" /><span>{t("admin.inbox.exporting")}</span></>) : (<><Download className="h-3.5 w-3.5" /><span>{t("admin.inbox.exportDownload")}</span></>)}
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmActionDialog open={confirmOpen} onOpenChange={setConfirmOpen} {...confirmTexts} cancelLabel={CONFIRM_TEXT.cancel} pending={exportMutation.isPending} onConfirm={() => { setConfirmOpen(false); doExport(); }} />
    </>
  );
};

export const AdminInboxExportButton: React.FC<AdminInboxExportButtonProps> = (props) => {
  const exportOn = useFlag("excel_data_export");
  return typeof window === "undefined" || !exportOn ? null : <AdminInboxExportButtonInner {...props} />;
};
