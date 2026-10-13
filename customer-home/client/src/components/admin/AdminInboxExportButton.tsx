import React, { useState } from "react";
import { Download, X, AlertCircle, FileSpreadsheet, Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { toast } from "sonner";
import { ConfirmActionDialog } from "./ConfirmActionDialog";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";

export const AdminInboxExportButton: React.FC = () => {
  const { t } = useI18n();
  const meQuery = trpc.admin?.me?.useQuery ? trpc.admin.me.useQuery() : ({ data: null } as any);
  const userRole = meQuery.data?.role ?? "";
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState("all");
  const [reason, setReason] = useState("");
  const [includeContact, setIncludeContact] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const exportMutation = trpc.consultationsExport?.exportCsv?.useMutation
    ? trpc.consultationsExport.exportCsv.useMutation({
        onSuccess: (data: any) => {
          if (data.truncated) {
            toast.warning(t("admin.inbox.exportTruncatedWarning"));
          }
          const blob = new Blob([data.csv || data.csvContent], { type: "text/csv;charset=utf-8;" });
          const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: data.fileName || "consultations.csv" });
          a.click();
          URL.revokeObjectURL(a.href);
          setOpen(false);
          setError(null);
          setReason("");
        },
        onError: (err: any) => setError(err.message || t("admin.inbox.exportError")),
      })
    : ({ mutate: () => {}, isPending: false } as any);

  if (userRole !== "president" && userRole !== "super_admin") return null;

  const handleDownload = () => {
    setError(null);
    if (!reason.trim() || reason.trim().length < 5) {
      setError(t("admin.inbox.exportReasonRequired"));
      return;
    }
    if (includeContact) { setConfirmOpen(true); return; }
    runExport();
  };
  const runExport = () => {
    exportMutation.mutate({
      from: from || undefined,
      to: to || undefined,
      status: status === "all" ? undefined : status,
      includeContact,
      reason: reason.trim(),
    });
  };

  return (
    <>
      <button
        data-testid="admin-inbox-export-btn"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-3 py-1.5 text-xs font-semibold text-[var(--admin-text-main)] transition-colors hover:border-[var(--admin-accent)] hover:bg-[var(--admin-accent-glow)] hover:text-[var(--admin-accent-text)]"
      >
        <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
        <span>{t("admin.inbox.exportCsv")}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 shadow-md">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-[var(--admin-accent-text)]" />
                <h3 className="text-base font-bold text-[var(--admin-text-main)]">{t("admin.inbox.exportModalTitle")}</h3>
              </div>
              <button onClick={() => setOpen(false)} className="rounded p-1 text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"><X className="h-4 w-4" /></button>
            </div>
            <p className="mb-4 text-xs text-[var(--admin-text-muted)]">{t("admin.inbox.exportModalDesc")}</p>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-medium text-[var(--admin-text-muted)]">
                    {t("admin.inbox.exportFrom")}
                  </label>
                  <input
                    type="date"
                    value={from}
                    onChange={(e) => setFrom(e.target.value)}
                    className="w-full rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1.5 text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[var(--admin-text-muted)]">
                    {t("admin.inbox.exportTo")}
                  </label>
                  <input
                    type="date"
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                    className="w-full rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1.5 text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium text-[var(--admin-text-muted)]">
                  {t("admin.inbox.exportStatus")}
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1.5 text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none"
                >
                  <option value="all">{t("admin.inbox.statusAll")}</option>
                  <option value="new">{t("admin.inbox.statusNew")}</option>
                  <option value="in_progress">{t("admin.inbox.statusInProgress")}</option>
                  <option value="submitted-to-hq">{t("admin.inbox.statusHq")}</option>
                  <option value="completed">{t("admin.inbox.statusCompleted")}</option>
                  <option value="cancelled">{t("admin.inbox.statusCancelled")}</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-medium text-[var(--admin-text-muted)]">
                  {t("admin.inbox.exportReason")}
                </label>
                <input
                  type="text"
                  value={reason}
                  placeholder={t("admin.inbox.exportReasonPlaceholder")}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1.5 text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none"
                />
              </div>

              <div className="rounded-lg border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-3">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeContact}
                    onChange={(e) => setIncludeContact(e.target.checked)}
                    className="mt-0.5 rounded border-[var(--admin-card-border)] text-[var(--admin-accent)] focus:ring-[var(--admin-accent)]"
                  />
                  <div>
                    <span className="font-semibold text-[var(--admin-text-main)]">{t("admin.inbox.exportIncludeContact")}</span>
                    <p className="mt-0.5 text-[11px] text-[var(--admin-warning-text)]">{t("admin.inbox.unmaskWarning")}</p>
                  </div>
                </label>
              </div>

              {error && (
                <div className="flex items-center gap-1.5 text-[var(--admin-danger)] text-xs">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-[var(--admin-card-border)] pt-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-[var(--admin-card-border)] px-3 py-1.5 text-xs text-[var(--admin-text-muted)] hover:bg-[var(--admin-accent-glow)]"
              >
                {t("admin.inbox.exportCancel")}
              </button>
              <button
                type="button"
                disabled={exportMutation.isPending}
                onClick={handleDownload}
                className="flex items-center gap-1.5 rounded-lg bg-[var(--admin-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--admin-on-accent)] transition-colors hover:opacity-90 disabled:opacity-50"
              >
                {exportMutation.isPending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{t("admin.inbox.exporting")}</span>
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" />
                    <span>{t("admin.inbox.exportDownload")}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmActionDialog open={confirmOpen} onOpenChange={setConfirmOpen} {...CONFIRM_TEXT.inboxContactCsv} cancelLabel={CONFIRM_TEXT.cancel} pending={exportMutation.isPending}
        onConfirm={() => { setConfirmOpen(false); runExport(); }} />
    </>
  );
};
