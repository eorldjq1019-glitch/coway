import React, { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { toast } from "sonner";
import { AdminInboxExportDialog, type ExportParams } from "./AdminInboxExportDialog";

interface AdminInboxExportButtonProps {
  source?: "partner";
}

const AdminInboxExportButtonInner: React.FC<AdminInboxExportButtonProps> = ({ source }) => {
  const { t } = useI18n();
  const meQuery = trpc.admin.me.useQuery();
  const userRole = meQuery.data?.role ?? "";
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const exportMutation = trpc.consultationsExport.exportCsv.useMutation({
    onSuccess: (data: any) => {
      if (data.truncated) {
        toast.warning(t("admin.inbox.exportTruncatedWarning"));
      }
      const blob = new Blob([data.csv || data.csvContent], { type: "text/csv;charset=utf-8;" });
      const a = Object.assign(document.createElement("a"), {
        href: URL.createObjectURL(blob),
        download: data.fileName || (source === "partner" ? "partner_leads.csv" : "consultations.csv"),
      });
      a.click();
      URL.revokeObjectURL(a.href);
      setOpen(false);
      setError(null);
    },
    onError: (err: any) => setError(err.message || t("admin.inbox.exportError")),
  });

  if (userRole !== "president" && userRole !== "super_admin") return null;

  const handleExport = (params: ExportParams) => {
    exportMutation.mutate({
      from: params.from || undefined,
      to: params.to || undefined,
      status: params.status === "all" ? undefined : params.status,
      includeContact: params.includeContact,
      reason: params.reason.trim(),
      source,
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

      <AdminInboxExportDialog
        open={open}
        onOpenChange={setOpen}
        onExport={handleExport}
        isPending={exportMutation.isPending}
        error={error}
        setError={setError}
      />
    </>
  );
};

export const AdminInboxExportButton: React.FC<AdminInboxExportButtonProps> = (props) => {
  if (typeof window === "undefined") return null;
  return <AdminInboxExportButtonInner {...props} />;
};

