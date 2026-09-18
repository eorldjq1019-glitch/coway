import React from "react";
import { trpc } from "../../lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { fmtKst } from "@/lib/adminDate";
import { Database, AlertOctagon, Server, CheckCircle2, XCircle, RefreshCw } from "lucide-react";

export const SystemStatusWidget: React.FC = () => {
  const { t } = useI18n();
  const statusQuery = trpc.leadSearch.systemStatus.useQuery(undefined, {
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });
  const healthQuery = trpc.systemConfigs.health.useQuery(undefined, {
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });

  const data = statusQuery.data;
  const healthChecks = healthQuery.data?.checks;
  const hasR2 = healthChecks ? healthChecks.r2 === "configured" : !!data?.health?.hasR2;
  const hasRedis = healthChecks ? healthChecks.redis === "configured" : !!data?.health?.hasRedis;
  const rateLimitBackend = healthChecks?.rateLimitBackend ?? (hasRedis ? "redis" : "memory");

  return (
    <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Server className="h-5 w-5 text-cyan-400" />
          <h3 className="text-sm font-bold text-slate-100">{t("systemStatus.title")}</h3>
        </div>
        <button
          onClick={() => {
            statusQuery.refetch();
            healthQuery.refetch();
          }}
          disabled={statusQuery.isFetching || healthQuery.isFetching}
          className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
        >
          <RefreshCw className={`h-3 w-3 ${statusQuery.isFetching || healthQuery.isFetching ? "animate-spin" : ""}`} />
          <span>{t("systemStatus.refresh")}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* 1. Firestore 백업 상태 */}
        <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">{t("systemStatus.backupTitle")}</span>
            <Database className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="my-2">
            <div className="text-sm font-semibold text-slate-200">
              {data?.lastBackupAt ? fmtKst(data.lastBackupAt) : t("systemStatus.noBackupRecord")}
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold ${
                !data?.backupStatus
                  ? "bg-slate-800/60 text-slate-400"
                  : data.backupStatus === "success" || data.backupStatus === "healthy"
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "bg-amber-500/10 text-amber-400"
              }`}
            >
              {data?.backupStatus ? data.backupStatus.toUpperCase() : t("systemStatus.noRecord")}
            </span>
          </div>
        </div>

        {/* 2. 동기화 실패(sync_failures) 건수 */}
        <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">{t("systemStatus.syncFailuresTitle")}</span>
            <AlertOctagon className="h-4 w-4 text-amber-400" />
          </div>
          <div className="my-2">
            <div className="text-2xl font-bold text-slate-100">
              {data?.syncFailuresCount ?? 0}
              <span className="text-xs font-normal text-slate-400 ml-1">{t("systemStatus.cases")}</span>
            </div>
            <p className="text-[11px] text-slate-500">
              {(data?.syncFailuresCount ?? 0) === 0 ? t("systemStatus.allSynced") : t("systemStatus.hasFailures")}
            </p>
          </div>
        </div>

        {/* 3. 인프라 상태 (R2, Redis) */}
        <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">{t("systemStatus.infraTitle")}</span>
            <Server className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="my-2 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Cloudflare R2:</span>
              <span className="flex items-center gap-1 font-medium text-slate-300">
                {hasR2 ? <CheckCircle2 className="h-3 w-3 text-emerald-400" /> : <XCircle className="h-3 w-3 text-slate-500" />}
                {hasR2 ? "Active" : "Local Mock"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Upstash Redis:</span>
              <span className="flex items-center gap-1 font-medium text-slate-300">
                {hasRedis ? <CheckCircle2 className="h-3 w-3 text-emerald-400" /> : <XCircle className="h-3 w-3 text-slate-500" />}
                {hasRedis ? "Distributed" : "In-Memory"}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-800/60 pt-1 mt-1 text-[11px]">
              <span className="text-slate-400">보안 가드 (CSP / 본문):</span>
              <span className="font-mono text-cyan-300">
                csp: report-only ({healthChecks?.cspViolationsCount ?? 0}건) · limit: 1mb · {rateLimitBackend}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 최근 실패 목록 5건 */}
      {(data?.recentSyncFailures || []).length > 0 && (
        <div className="mt-3 rounded-xl border border-rose-950/40 bg-rose-950/10 p-3">
          <div className="mb-2 text-xs font-semibold text-rose-300">{t("systemStatus.recentFailuresList")}</div>
          <div className="space-y-1">
            {(data?.recentSyncFailures || []).map((fail: any) => (
              <div key={fail.id} className="flex items-center justify-between text-[11px] text-slate-400">
                <span>{fail.channel || "Sync Job"}: {fail.error || "Unknown Error"}</span>
                <span className="text-slate-500">{fail.failedAt ? fmtKst(fail.failedAt, { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : ""}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
export default SystemStatusWidget;
