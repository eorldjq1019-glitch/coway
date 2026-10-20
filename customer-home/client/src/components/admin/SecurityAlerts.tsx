import React from "react";
import { ShieldAlert, CheckCircle } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { OPS_MONITOR_TEXT } from "@/lib/opsMonitorText";

export interface SecurityAlertItem {
  id: string;
  type: string;
  severity: "critical" | "high" | "medium" | "low";
  message: string;
  createdAt: string;
}

export interface SecurityAlertsProps {
  className?: string;
}

export const SecurityAlerts: React.FC<SecurityAlertsProps> = ({ className = "" }) => {
  const me = trpc.admin.me.useQuery(undefined, { retry: false });
  const canView = me.data?.role === "president" || me.data?.role === "super_admin";
  const { data, isLoading, error } = trpc.auditLogs.securityAlerts.useQuery(undefined, {
    retry: false,
    enabled: canView,
  });

  return (
    <div
      className={`rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 text-xs text-[var(--admin-text-main)] space-y-4 ${className}`}
    >
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-[var(--admin-warning-text)]" />
          <h4 className="text-sm font-bold text-[var(--admin-text-main)]">
            {OPS_MONITOR_TEXT.securityTitle}
          </h4>
        </div>
      </div>

      {(me.isLoading || (canView && isLoading)) && (
        <div className="py-4 text-center text-[11px] text-[var(--admin-text-muted)]">
          {OPS_MONITOR_TEXT.securityLoading}
        </div>
      )}

      {me.data && !canView && (
        <div className="py-4 text-center text-[11px] text-[var(--admin-danger-text)]">
          {OPS_MONITOR_TEXT.securityPresidentOnly}
        </div>
      )}

      {error && (
        <div className="py-4 text-center text-[11px] text-[var(--admin-danger-text)]">
          {error.data?.code === "FORBIDDEN"
            ? OPS_MONITOR_TEXT.securityPresidentOnly
            : OPS_MONITOR_TEXT.statusLoadFail}
        </div>
      )}

      {!isLoading && !error && data && (
        <div className="space-y-4">
          {data.unmaskTop.length === 0 && data.lateNight.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-4 text-[11px] text-[var(--admin-text-muted)]">
              <CheckCircle className="h-4 w-4 text-[var(--admin-success-text)]" />
              <span>{OPS_MONITOR_TEXT.noAlerts}</span>
            </div>
          ) : (
            <>
              {data.unmaskTop.length > 0 && (
                <div className="space-y-2">
                  <div className="font-semibold text-[11px] text-[var(--admin-text-muted)]">
                    {OPS_MONITOR_TEXT.unmaskCount}
                  </div>
                  <ul className="space-y-1">
                    {data.unmaskTop.map((item, idx) => (
                      <li key={idx} className="flex items-center justify-between text-[11px]">
                        <span className={item.actorName ? "text-[var(--admin-text-main)]" : "font-mono text-[var(--admin-text-main)]"}>
                          {item.actorName ? `${item.actorName} (${item.actorRoleLabel ?? "기타"})` : item.who}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={
                              item.over
                                ? "font-bold text-[var(--admin-danger-text)]"
                                : "text-[var(--admin-text-muted)]"
                            }
                          >
                            {item.count}
                          </span>
                          {item.over && (
                            <span className="rounded bg-[var(--admin-danger-soft)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--admin-danger-text)]">
                              {OPS_MONITOR_TEXT.overThreshold}
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-2">
                <div className="font-semibold text-[11px] text-[var(--admin-text-muted)]">
                  {OPS_MONITOR_TEXT.lateNightCount}
                </div>
                {data.lateNight.length === 0 ? (
                  <div className="text-[11px] text-[var(--admin-text-muted)]">
                    {OPS_MONITOR_TEXT.noLateNight}
                  </div>
                ) : (
                  <ul className="space-y-1">
                    {data.lateNight.map((item, idx) => (
                      <li key={idx} className="flex items-center justify-between text-[11px]">
                        <span className={item.actorName ? "text-[var(--admin-text-main)]" : "font-mono text-[var(--admin-text-main)]"}>
                          {item.actorName ? `${item.actorName} (${item.actorRoleLabel ?? "기타"})` : item.who}
                        </span>
                        <span className="font-bold text-[var(--admin-warning-text)]">
                          {item.count}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}

          {data.truncated && (
            <div className="border-t border-[var(--admin-card-border)] pt-2 text-[11px] text-[var(--admin-text-muted)]">
              {OPS_MONITOR_TEXT.truncated}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SecurityAlerts;
