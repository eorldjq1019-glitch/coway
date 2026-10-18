import React from "react";
import { trpc } from "../../lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { fmtKst, fmtRelativeKst } from "@/lib/adminDate";
import { OPS_MONITOR_TEXT } from "@/lib/opsMonitorText";
import { Database, AlertOctagon, Server, CheckCircle2, XCircle, RefreshCw } from "lucide-react";
import { usePollInterval, ADMIN_POLL_INTERVALS } from "@/lib/adminPolling";

export const SystemStatusWidget: React.FC = () => {
  const { t } = useI18n();
  const statusQuery = trpc.leadSearch.systemStatus.useQuery(undefined, {
    refetchInterval: usePollInterval(ADMIN_POLL_INTERVALS.SYSTEM_STATUS),
    refetchIntervalInBackground: false,
  });
  const healthQuery = trpc.systemConfigs.health.useQuery(undefined, {
    refetchInterval: usePollInterval(ADMIN_POLL_INTERVALS.SYSTEM_STATUS),
    refetchIntervalInBackground: false,
  });

  const data = statusQuery.data;
  const loadFailed = statusQuery.isError || healthQuery.isError || !!(data as any)?.statusError;
  const healthChecks = healthQuery.data?.checks;
  const hasR2 = healthChecks ? healthChecks.r2 === "configured" : !!data?.health?.hasR2;
  const hasRedis = healthChecks ? healthChecks.redis === "configured" : !!data?.health?.hasRedis;
  const rateLimitBackend = healthChecks?.rateLimitBackend ?? (hasRedis ? "redis" : "memory");

  return (
    <div className="space-y-4 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5">
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <Server className="h-5 w-5 text-[var(--admin-accent-text)]" />
          <h3 className="text-sm font-bold text-[var(--admin-text-main)]">{t("systemStatus.title")}</h3>
        </div>
        <button
          onClick={() => {
            statusQuery.refetch();
            healthQuery.refetch();
          }}
          disabled={statusQuery.isFetching || healthQuery.isFetching}
          className="flex items-center gap-1 rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1 text-xs text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
        >
          <RefreshCw className={`h-3 w-3 ${statusQuery.isFetching || healthQuery.isFetching ? "animate-spin" : ""}`} />
          <span>{t("systemStatus.refresh")}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* 1. Firestore 백업 상태 */}
        <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--admin-text-muted)]">{t("systemStatus.backupTitle")}</span>
            <Database className="h-4 w-4 text-[var(--admin-accent-text)]" />
          </div>
          <div className="my-2">
            <div className="text-sm font-semibold text-[var(--admin-text-main)]">
              {data?.lastBackupAt ? fmtKst(data.lastBackupAt) : t("systemStatus.noBackupRecord")}
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold ${
                !data?.backupStatus
                  ? "bg-[var(--admin-card)] text-[var(--admin-text-muted)]"
                  : data.backupStatus === "success" || data.backupStatus === "healthy"
                    ? "bg-[var(--admin-success-soft)] text-[var(--admin-success-text)]"
                    : "bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)]"
              }`}
            >
              {data?.backupStatus ? data.backupStatus.toUpperCase() : t("systemStatus.noRecord")}
            </span>
          </div>
        </div>

        {/* 2. 동기화 실패(sync_failures) 건수 */}
        <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--admin-text-muted)]">{t("systemStatus.syncFailuresTitle")}</span>
            <AlertOctagon className="h-4 w-4 text-[var(--admin-warning-text)]" />
          </div>
          <div className="my-2">
            <div className="text-2xl font-bold text-[var(--admin-text-main)]">
              {loadFailed ? "-" : (data?.syncFailuresCount ?? 0)}
              <span className="text-xs font-normal text-[var(--admin-text-muted)] ml-1">{t("systemStatus.cases")}</span>
            </div>
            {loadFailed ? (
              <p className="text-[11px] text-[var(--admin-danger-text)]">{OPS_MONITOR_TEXT.statusLoadFail}</p>
            ) : (
              <p className="text-[11px] text-[var(--admin-text-muted)]">
                {(data?.syncFailuresCount ?? 0) === 0 ? t("systemStatus.allSynced") : t("systemStatus.hasFailures")}
              </p>
            )}
          </div>
        </div>

        {/* 3. 인프라 상태 (R2, Redis) */}
        <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--admin-text-muted)]">{t("systemStatus.infraTitle")}</span>
            <Server className="h-4 w-4 text-[var(--admin-accent-text)]" />
          </div>
          <div className="my-2 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[var(--admin-text-muted)]">Cloudflare R2:</span>
              <span className="flex items-center gap-1 font-medium text-[var(--admin-text-main)]">
                {hasR2 ? <CheckCircle2 className="h-3 w-3 text-[var(--admin-success-text)]" /> : <XCircle className="h-3 w-3 text-[var(--admin-text-muted)]" />}
                {hasR2 ? "Active" : "Local Mock"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--admin-text-muted)]">Upstash Redis:</span>
              <span className="flex items-center gap-1 font-medium text-[var(--admin-text-main)]">
                {hasRedis ? <CheckCircle2 className="h-3 w-3 text-[var(--admin-success-text)]" /> : <XCircle className="h-3 w-3 text-[var(--admin-text-muted)]" />}
                {hasRedis ? "Distributed" : "In-Memory"}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-[var(--admin-card-border)] pt-1 mt-1 text-[11px]">
              <span className="text-[var(--admin-text-muted)]">보안 가드 (CSP / 본문):</span>
              <span className="font-mono text-[var(--admin-accent-text)]">
                csp: report-only ({healthChecks?.cspViolationsCount ?? 0}건) · limit: 1mb · {rateLimitBackend}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 최근 실패 목록 5건 */}
      {(data?.recentSyncFailures || []).length > 0 && (
        <div className="mt-3 rounded-xl border border-[var(--admin-danger-border)] bg-[var(--admin-danger-soft)] p-3">
          <div className="mb-2 text-xs font-semibold text-[var(--admin-danger-text)]">{t("systemStatus.recentFailuresList")}</div>
          <div className="space-y-1">
            {(data?.recentSyncFailures || []).map((fail: any) => (
              <div key={fail.id} className="flex items-center justify-between text-[11px] text-[var(--admin-text-muted)]">
                <span>{fail.stage || OPS_MONITOR_TEXT.syncJob}: {fail.reason || OPS_MONITOR_TEXT.unknownError}</span>
                <span className="text-[var(--admin-text-muted)]">{fail.failedAt ? fmtRelativeKst(fail.failedAt) : ""}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
export default SystemStatusWidget;
