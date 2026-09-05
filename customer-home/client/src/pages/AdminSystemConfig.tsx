import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { SystemConfigForm } from "@/components/admin/SystemConfigForm";
import { Button } from "@/components/ui/button";
import { RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";

export function AdminSystemConfig() {
  const { t } = useI18n();
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const exportMutation = trpc.systemConfigs.exportStaticSnapshot.useMutation();

  const handleRefreshStaticShell = async () => {
    setStatusMsg(null);
    try {
      await exportMutation.mutateAsync();
      setStatusMsg({ type: "success", text: t("systemConfig.staticShellRefreshed") });
      setTimeout(() => setStatusMsg(null), 4000);
    } catch (err: any) {
      setStatusMsg({ type: "error", text: err.message || t("systemConfig.staticShellFailed") });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-slate-800 bg-slate-900/50">
        <div>
          <h2 className="text-sm font-semibold text-slate-200">
            {t("systemConfig.staticShellTitle")}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {t("systemConfig.staticShellDesc")}
          </p>
        </div>
        <Button
          onClick={handleRefreshStaticShell}
          disabled={exportMutation.isPending}
          variant="outline"
          className="h-9 px-3 text-xs border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/10 flex items-center gap-2"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${exportMutation.isPending ? "animate-spin" : ""}`} />
          <span>{t("systemConfig.refreshStaticShellButton")}</span>
        </Button>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center gap-2 p-3 rounded-lg text-xs ${
            statusMsg.type === "success"
              ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-300"
              : "bg-red-500/10 border border-red-500/30 text-red-300"
          }`}
        >
          {statusMsg.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <SystemConfigForm />
    </div>
  );
}

export default AdminSystemConfig;
