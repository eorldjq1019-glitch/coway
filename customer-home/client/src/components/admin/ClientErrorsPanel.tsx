import React, { useEffect, useState, useCallback } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { AlertTriangle, Monitor, Smartphone, Tablet, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { fmtKst } from "@/lib/adminDate";
import { OPS_MONITOR_TEXT } from "@/lib/opsMonitorText";

interface ClientErrorItem {
  id: string; message: string; count: number; lastSeenAt: string; url: string; buildId: string;
}
interface ScaleStatus {
  monthKey: string; monthErrors: number; monthVisitors: number;
  errorLimit: number; visitorLimit: number; lastNotifiedAt: string | null; nextResetDays?: number;
}
interface SummaryData {
  totalCount24h: number; topErrors: ClientErrorItem[];
  deviceDistribution: { desktop: number; mobile: number; tablet: number };
  scaleStatus?: ScaleStatus;
}

function calcKstNextResetDays(): number {
  const d = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit" }).format(d).split("-").map(Number);
  const nextY = parts[1] === 12 ? parts[0] + 1 : parts[0], nextM = parts[1] === 12 ? 1 : parts[1] + 1;
  const nextReset = new Date(`${nextY}-${String(nextM).padStart(2, "0")}-01T00:00:00+09:00`);
  return Math.max(1, Math.ceil((nextReset.getTime() - d.getTime()) / (1000 * 60 * 60 * 24)));
}

export const ClientErrorsPanel: React.FC = () => {
  const { t } = useI18n();
  const [data, setData] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasAccessError, setHasAccessError] = useState(false);
  const [fetchFailed, setFetchFailed] = useState(false);

  const opsTrpc = (trpc as any).operations;
  const alertsQuery = opsTrpc?.scaleAlerts?.list?.useQuery ? opsTrpc.scaleAlerts.list.useQuery() : { data: [] };
  const alertHistory = alertsQuery.data || [];

  const fetchSummary = useCallback(async () => {
    setLoading(true); setHasAccessError(false); setFetchFailed(false);
    try {
      let authHeader: Record<string, string> = {};
      try {
        const { getFirebase } = await import("@/lib/firebase");
        const { auth } = await getFirebase();
        const token = await auth?.currentUser?.getIdToken();
        if (token) authHeader = { Authorization: `Bearer ${token}` };
      } catch {}
      const res = await fetch("/api/client-errors", { credentials: "include", headers: { ...authHeader } });
      if (!res.ok) { if (res.status === 403) setHasAccessError(true); else setFetchFailed(true); return; }
      const json = await res.json();
      if (json.ok && json.summary) setData(json.summary);
    } catch { setFetchFailed(true); } finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchSummary(); }, [fetchSummary]);

  if (hasAccessError) return <div className="rounded-xl border border-[var(--admin-warning-border)] bg-[var(--admin-warning-soft)] p-4 text-xs text-[var(--admin-warning-text)]">{t("clientErrors.accessDenied")}</div>;

  const topList = data?.topErrors ?? [], devices = data?.deviceDistribution ?? { desktop: 0, mobile: 0, tablet: 0 };
  const monthErrors = data?.scaleStatus?.monthErrors ?? 0, monthVisitors = data?.scaleStatus?.monthVisitors ?? 0;
  const errorLimit = data?.scaleStatus?.errorLimit || 5000, visitorLimit = data?.scaleStatus?.visitorLimit || 10000;
  const errPct = Math.min(100, Math.round((monthErrors / errorLimit) * 100));
  const visPct = Math.min(100, Math.round((monthVisitors / visitorLimit) * 100));
  const nextReset = data?.scaleStatus?.nextResetDays ?? calcKstNextResetDays();

  return (
    <section className="space-y-4 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5">
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-[var(--admin-danger)]" />
          <div><h3 className="text-sm font-bold text-[var(--admin-text-main)]">{t("clientErrors.title")}</h3><p className="text-xs text-[var(--admin-text-muted)]">{t("clientErrors.description")}</p></div>
        </div>
        <Button variant="outline" size="sm" onClick={() => { fetchSummary(); alertsQuery.refetch?.(); }} disabled={loading} className="h-8 gap-1 text-xs">
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /><span>{t("clientErrors.refresh")}</span>
        </Button>
      </div>

      <div className="space-y-3 rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_70%,transparent)] p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs"><span className="font-semibold text-[var(--admin-text-muted)]">{t("clientErrors.monthErrors")}</span><span className={`font-mono font-bold ${errPct >= 90 ? "text-[var(--admin-danger)]" : errPct >= 60 ? "text-[var(--admin-warning)]" : "text-[var(--admin-text-main)]"}`}>{monthErrors.toLocaleString()} / {errorLimit.toLocaleString()}</span></div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--admin-card-border)]"><div className={`h-full transition-all duration-500 ${errPct >= 90 ? "bg-[var(--admin-danger)]" : errPct >= 60 ? "bg-[var(--admin-warning)]" : "bg-[var(--admin-accent)]"}`} style={{ width: `${errPct}%` }} /></div>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs"><span className="font-semibold text-[var(--admin-text-muted)]">{t("clientErrors.monthVisitors")}</span><span className={`font-mono font-bold ${visPct >= 90 ? "text-[var(--admin-danger)]" : visPct >= 60 ? "text-[var(--admin-warning)]" : "text-[var(--admin-text-main)]"}`}>{monthVisitors.toLocaleString()} / {visitorLimit.toLocaleString()}</span></div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--admin-card-border)]"><div className={`h-full transition-all duration-500 ${visPct >= 90 ? "bg-[var(--admin-danger)]" : visPct >= 60 ? "bg-[var(--admin-warning)]" : "bg-[var(--admin-success)]"}`} style={{ width: `${visPct}%` }} /></div>
          </div>
          <div className="flex flex-col justify-center text-xs"><span className="text-[var(--admin-text-muted)]">{t("clientErrors.lastAlertTime")}</span><span className="mt-1 font-mono font-medium text-[var(--admin-text-main)]">{data?.scaleStatus?.lastNotifiedAt ? fmtKst(data.scaleStatus.lastNotifiedAt) : t("clientErrors.noAlertYet")}</span></div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-t border-[var(--admin-card-border)] pt-2 text-[11px] text-[var(--admin-text-muted)]">
          <span className="font-medium text-[var(--admin-accent-text)]">{t("clientErrors.resetInfo", { days: nextReset, defaultValue: `매월 1일 00:00(KST) 초기화 · 다음 초기화까지 ${nextReset}일` })}</span>
          <span className="text-[11px] text-[var(--admin-text-muted)] sm:max-w-md">{t("clientErrors.scaleFootnote")}</span>
        </div>
      </div>

      {fetchFailed && <p className="text-[11px] text-[var(--admin-danger-text)]">{OPS_MONITOR_TEXT.clientErrorsLoadFail}</p>}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_50%,transparent)] p-3.5"><span className="text-xs text-[var(--admin-text-muted)]">{t("clientErrors.recent24h")}</span><div className="mt-2 text-2xl font-bold text-[var(--admin-danger)]">{data?.totalCount24h ?? 0}<span className="ml-1 text-xs font-normal text-[var(--admin-text-muted)]">{t("clientErrors.cases")}</span></div></div>
        {[{ label: t("clientErrors.desktop"), count: devices.desktop, icon: Monitor, color: "text-[var(--admin-accent-text)]" },
          { label: t("clientErrors.mobile"), count: devices.mobile, icon: Smartphone, color: "text-[var(--admin-success-text)]" },
          { label: t("clientErrors.tablet"), count: devices.tablet, icon: Tablet, color: "text-[var(--admin-accent-text)]" },
        ].map(({ label, count, icon: Icon, color }) => (
          <div key={label} className="rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_50%,transparent)] p-3.5"><span className="flex items-center gap-1 text-xs text-[var(--admin-text-muted)]"><Icon className={`h-3.5 w-3.5 ${color}`} /> {label}</span><div className="mt-2 text-xl font-bold text-[var(--admin-text-main)]">{count}<span className="ml-1 text-xs font-normal text-[var(--admin-text-muted)]">{t("clientErrors.cases")}</span></div></div>
        ))}
      </div>

      <div className="space-y-2">
        <h4 className="text-xs font-semibold text-[var(--admin-text-muted)]">{t("clientErrors.topErrors")}</h4>
        {topList.length === 0 ? <div className="rounded-xl border border-dashed border-[var(--admin-card-border)] p-4 text-center text-xs text-[var(--admin-text-muted)]">{t("clientErrors.noErrors")}</div> : (
          <div className="overflow-x-auto rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_40%,transparent)]">
            <table className="w-full text-left text-xs"><thead className="border-b border-[var(--admin-card-border)] text-[var(--admin-text-muted)]"><tr><th className="p-2">{t("clientErrors.message")}</th><th className="p-2 text-center">{t("clientErrors.count")}</th><th className="p-2">{t("clientErrors.page")}</th><th className="p-2">{t("clientErrors.buildId")}</th><th className="p-2">{t("clientErrors.lastSeen")}</th></tr></thead>
              <tbody className="divide-y divide-[var(--admin-card-border)] text-[var(--admin-text-muted)]">{topList.map((err) => (
                <tr key={err.id} className="hover:bg-[var(--admin-accent-glow)]"><td className="max-w-xs truncate p-2 font-mono text-[11px] text-[var(--admin-danger-text)]" title={err.message}>{err.message}</td><td className="p-2 text-center font-bold text-[var(--admin-text-main)]">{err.count}</td><td className="p-2 font-mono text-[11px] text-[var(--admin-text-muted)]">{err.url}</td><td className="p-2 font-mono text-[11px] text-[var(--admin-text-muted)]">{err.buildId}</td><td className="p-2 text-[11px] text-[var(--admin-text-muted)]">{fmtKst(err.lastSeenAt)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-[var(--admin-card-border)] pt-3">
        <h4 className="text-xs font-semibold text-[var(--admin-text-muted)]">{t("clientErrors.alertHistoryTitle")}</h4>
        {alertHistory.length === 0 ? <div className="rounded-xl border border-dashed border-[var(--admin-card-border)] p-4 text-center text-xs text-[var(--admin-text-muted)]">{t("clientErrors.noAlertHistory")}</div> : (
          <div className="overflow-x-auto rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_40%,transparent)]">
            <table className="w-full text-left text-xs"><thead className="border-b border-[var(--admin-card-border)] text-[var(--admin-text-muted)]"><tr><th className="p-2">{t("clientErrors.alertMonth")}</th><th className="p-2">{t("clientErrors.alertType")}</th><th className="p-2">{t("clientErrors.alertSentAt")}</th><th className="p-2 text-right">{t("clientErrors.alertCount")}</th></tr></thead>
              <tbody className="divide-y divide-[var(--admin-card-border)] text-[var(--admin-text-muted)] font-mono text-[11px]">{alertHistory.map((a: any) => (
                <tr key={a.id} className="hover:bg-[var(--admin-accent-glow)]"><td className="p-2 font-bold text-[var(--admin-text-main)]">{a.month}</td><td className="p-2 text-[var(--admin-warning-text)]">{a.key}</td><td className="p-2 text-[var(--admin-text-muted)]">{fmtKst(a.sentAt)}</td><td className="p-2 text-right text-[var(--admin-text-main)]">{a.count?.toLocaleString?.() ?? a.count}</td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
export default ClientErrorsPanel;
