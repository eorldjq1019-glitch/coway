import React, { useState } from "react";
import { Download, X, AlertCircle, FileSpreadsheet, Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { toast } from "sonner";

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
        className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-500/50 hover:bg-slate-800 hover:text-cyan-300"
      >
        <FileSpreadsheet className="h-3.5 w-3.5 text-cyan-400" />
        <span>{t("admin.inbox.exportCsv")}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-cyan-400" />
                <h3 className="text-base font-bold text-slate-100">{t("admin.inbox.exportModalTitle")}</h3>
              </div>
              <button onClick={() => setOpen(false)} className="rounded p-1 text-slate-400 hover:text-white"><X className="h-4 w-4" /></button>
            </div>
            <p className="mb-4 text-xs text-slate-400">{t("admin.inbox.exportModalDesc")}</p>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-medium text-slate-300">
                    {t("admin.inbox.exportFrom")}
                  </label>
                  <input
                    type="date"
                    value={from}
                    onChange={(e) => setFrom(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-slate-200 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-300">
                    {t("admin.inbox.exportTo")}
                  </label>
                  <input
                    type="date"
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-slate-200 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-300">
                  {t("admin.inbox.exportStatus")}
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-slate-200 focus:border-cyan-500 focus:outline-none"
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
                <label className="mb-1 block font-medium text-slate-300">
                  {t("admin.inbox.exportReason")}
                </label>
                <input
                  type="text"
                  value={reason}
                  placeholder={t("admin.inbox.exportReasonPlaceholder")}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-slate-200 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeContact}
                    onChange={(e) => setIncludeContact(e.target.checked)}
                    className="mt-0.5 rounded border-slate-700 text-cyan-500 focus:ring-cyan-500"
                  />
                  <div>
                    <span className="font-semibold text-slate-200">{t("admin.inbox.exportIncludeContact")}</span>
                    <p className="mt-0.5 text-[11px] text-amber-400/90">{t("admin.inbox.unmaskWarning")}</p>
                  </div>
                </label>
              </div>

              {error && (
                <div className="flex items-center gap-1.5 text-rose-400 text-xs">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
              >
                {t("admin.inbox.exportCancel")}
              </button>
              <button
                type="button"
                disabled={exportMutation.isPending}
                onClick={handleDownload}
                className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 disabled:opacity-50"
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
    </>
  );
};
