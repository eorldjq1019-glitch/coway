import React, { useEffect, useState, useCallback } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { AlertTriangle, Monitor, Smartphone, Tablet, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ClientErrorItem {
  id: string;
  message: string;
  count: number;
  lastSeenAt: string;
  url: string;
  buildId: string;
  userAgent: string;
}

interface SummaryData {
  totalCount24h: number;
  topErrors: ClientErrorItem[];
  deviceDistribution: {
    desktop: number;
    mobile: number;
    tablet: number;
  };
}

export const ClientErrorsPanel: React.FC = () => {
  const { t } = useI18n();
  const [data, setData] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasAccessError, setHasAccessError] = useState(false);

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setHasAccessError(false);
    try {
      let authHeader: Record<string, string> = {};
      try {
        const { getFirebase } = await import("@/lib/firebase");
        const { auth } = await getFirebase();
        const token = await auth?.currentUser?.getIdToken();
        if (token) authHeader = { Authorization: `Bearer ${token}` };
      } catch {
        // fallback to cookie session
      }

      const res = await fetch("/api/client-errors", {
        credentials: "include",
        headers: { ...authHeader },
      });

      if (!res.ok) {
        if (res.status === 403) setHasAccessError(true);
        return;
      }
      const json = await res.json();
      if (json.ok && json.summary) {
        setData(json.summary);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  if (hasAccessError) {
    return (
      <div className="rounded-xl border border-amber-800/40 bg-amber-950/20 p-4 text-xs text-amber-300">
        {t("clientErrors.accessDenied")}
      </div>
    );
  }

  const topList = data?.topErrors ?? [];
  const devices = data?.deviceDistribution ?? { desktop: 0, mobile: 0, tablet: 0 };

  return (
    <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-rose-400" />
          <div>
            <h3 className="text-sm font-bold text-slate-100">{t("clientErrors.title")}</h3>
            <p className="text-xs text-slate-400">{t("clientErrors.description")}</p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={fetchSummary}
          disabled={loading}
          className="h-8 gap-1 text-xs"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          <span>{t("clientErrors.refresh")}</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3.5">
          <span className="text-xs text-slate-400">{t("clientErrors.recent24h")}</span>
          <div className="mt-2 text-2xl font-bold text-rose-400">
            {data?.totalCount24h ?? 0}
            <span className="ml-1 text-xs font-normal text-slate-500">{t("clientErrors.cases")}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3.5">
          <span className="flex items-center gap-1 text-xs text-slate-400">
            <Monitor className="h-3.5 w-3.5 text-cyan-400" /> {t("clientErrors.desktop")}
          </span>
          <div className="mt-2 text-xl font-bold text-slate-200">
            {devices.desktop}
            <span className="ml-1 text-xs font-normal text-slate-500">{t("clientErrors.cases")}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3.5">
          <span className="flex items-center gap-1 text-xs text-slate-400">
            <Smartphone className="h-3.5 w-3.5 text-emerald-400" /> {t("clientErrors.mobile")}
          </span>
          <div className="mt-2 text-xl font-bold text-slate-200">
            {devices.mobile}
            <span className="ml-1 text-xs font-normal text-slate-500">{t("clientErrors.cases")}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3.5">
          <span className="flex items-center gap-1 text-xs text-slate-400">
            <Tablet className="h-3.5 w-3.5 text-purple-400" /> {t("clientErrors.tablet")}
          </span>
          <div className="mt-2 text-xl font-bold text-slate-200">
            {devices.tablet}
            <span className="ml-1 text-xs font-normal text-slate-500">{t("clientErrors.cases")}</span>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <h4 className="text-xs font-semibold text-slate-300">{t("clientErrors.topErrors")}</h4>
        {topList.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
            {t("clientErrors.noErrors")}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800/80 bg-slate-950/40">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="p-2.5">{t("clientErrors.message")}</th>
                  <th className="p-2.5 text-center">{t("clientErrors.count")}</th>
                  <th className="p-2.5">{t("clientErrors.page")}</th>
                  <th className="p-2.5">{t("clientErrors.buildId")}</th>
                  <th className="p-2.5">{t("clientErrors.lastSeen")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {topList.map((err) => (
                  <tr key={err.id} className="hover:bg-slate-900/40">
                    <td className="max-w-xs truncate p-2.5 font-mono text-[11px] text-rose-300" title={err.message}>
                      {err.message}
                    </td>
                    <td className="p-2.5 text-center font-bold text-slate-100">{err.count}</td>
                    <td className="p-2.5 font-mono text-[11px] text-slate-400">{err.url}</td>
                    <td className="p-2.5 font-mono text-[11px] text-slate-500">{err.buildId}</td>
                    <td className="p-2.5 text-[11px] text-slate-400">{new Date(err.lastSeenAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
export default ClientErrorsPanel;
