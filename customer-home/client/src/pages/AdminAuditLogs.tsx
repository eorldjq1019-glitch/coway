import { useState } from "react";
import { Download, RefreshCw, ChevronDown, ChevronUp, Lock } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import AdminShell from "./AdminShell";
import { AdminProtected } from "./AdminAuth";
import { useI18n } from "@/lib/i18n/useI18n";
import { toast } from "sonner";
import { fmtKst, kstDayRangeIso } from "@/lib/adminDate";
import { AdminAuditLogFilters, useAuditLogPaging } from "@/components/admin/AdminAuditLogFilters";
import { auditActionLabel, auditEntityLabel } from "@/lib/adminAuditActionLabels";
import { AUDIT_LOG_TEXT } from "@/lib/auditLogText";
import { escapeCsv } from "@shared/csvEscape";
import { ymdKst } from "@shared/kst";

const LIMIT = 100;

function AuditViewer() {
  const { t } = useI18n();
  const [actorId, setActorId] = useState("");
  const [action, setAction] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const kstRange = kstDayRangeIso(from, to);
  const actorTerm = actorId.trim();
  const baseInput = {
    actorId: actorTerm && !actorTerm.includes("@") ? actorTerm : undefined,
    actorEmail: actorTerm.includes("@") ? actorTerm : undefined,
    action: action === "all" ? undefined : action,
    from: kstRange.from,
    to: kstRange.to,
    limit: LIMIT,
  };
  const { query, logs, hasMore, loadMore, loadingMore } = useAuditLogPaging(baseInput, LIMIT);
  const logExport = trpc.auditLogs.logViewerExport.useMutation();

  const meQuery = trpc.admin?.me?.useQuery ? trpc.admin.me.useQuery() : ({ data: null } as any);
  const isSuperAdmin = meQuery.data?.role === "super_admin";

  const exportCsvMutation = trpc.auditLogs?.exportCsv?.useMutation
    ? trpc.auditLogs.exportCsv.useMutation({
        onSuccess: (data: any) => {
          const blob = new Blob([data.csv || data.csvContent], { type: "text/csv;charset=utf-8;" });
          const a = Object.assign(document.createElement("a"), {
            href: URL.createObjectURL(blob),
            download: data.fileName || "audit-logs.csv",
          });
          a.click();
          URL.revokeObjectURL(a.href);
        },
        onError: (e: any) => toast.error(e?.message || "오류가 발생했습니다"),
      })
    : null;

  const handleServerExportCsv = () => {
    exportCsvMutation?.mutate({ from: kstRange.from, to: kstRange.to, action: action === "all" ? undefined : action });
  };

  const handleExportCsv = async () => {
    try {
      await logExport.mutateAsync({ rowCount: logs.length, filters: { actorId: actorId || undefined, action, from, to } });
    } catch {
      toast.error(AUDIT_LOG_TEXT.exportLogFail);
      return;
    }
    const csvHeader = "\uFEFF일시,작업자ID,이메일,액션,대상종류,대상ID,변경전데이터,변경후데이터\n";
    const rows = logs.map((l) =>
      [fmtKst(l.createdAt), l.actorId, l.actorEmail, l.action, l.entityType, l.entityId, l.beforeJson ?? "", l.afterJson ?? ""].map(escapeCsv).join(",")
    );
    const blob = new Blob([csvHeader + rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `coway-audit-log-${ymdKst()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell eyebrow="SECURITY GOVERNANCE" title="감사 로그 뷰어">
      <main style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "2px 8px", background: "var(--admin-bg)", border: "1px solid var(--admin-success-border)", borderRadius: "6px", fontSize: "11px", fontWeight: 700, color: "var(--admin-success-text)" }}>
                <Lock size={11} /> {AUDIT_LOG_TEXT.retentionBadge}
              </span>
            </div>
            <h1 style={{ fontSize: "20px", fontWeight: 800, margin: 0, color: "var(--admin-text-main)" }}>시스템 보안 감사 로그</h1>
            <p style={{ fontSize: "13px", color: "var(--admin-text-muted)", margin: "2px 0 0" }}>{AUDIT_LOG_TEXT.retentionDesc}</p>
          </div>

          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <Button variant="outline" size="sm" onClick={() => query.refetch()} disabled={query.isFetching}>
              <RefreshCw size={13} className={query.isFetching ? "animate-spin mr-1" : "mr-1"} /> 새로고침
            </Button>
            {isSuperAdmin && (
              <Button size="sm" onClick={handleServerExportCsv} disabled={!exportCsvMutation || exportCsvMutation.isPending} style={{ backgroundColor: "var(--admin-accent)", color: "var(--admin-on-accent)" }}>
                <Download size={13} className="mr-1" /> {t("admin.auditLogs.exportCsv")}
              </Button>
            )}
            <Button size="sm" onClick={handleExportCsv} disabled={!logs.length} style={{ backgroundColor: "var(--admin-accent)", color: "var(--admin-on-accent)" }}>
              <Download size={13} className="mr-1" /> 법적 소명용 CSV 다운로드
            </Button>
          </div>
        </div>

        <AdminAuditLogFilters from={from} setFrom={setFrom} to={to} setTo={setTo} actorId={actorId} setActorId={setActorId} action={action} setAction={setAction} />

        {query.isLoading ? (
          <ExperienceState kind="loading" title="감사 로그 불러오는 중" description="시스템 감사 로그 목록을 불러오고 있습니다..." />
        ) : query.isError ? (
          <ExperienceState kind="error" title={ADMIN_STATE_TEXT.loadFailTitle} description={ADMIN_STATE_TEXT.loadFailDesc} actionLabel={ADMIN_STATE_TEXT.retry} onAction={() => query.refetch()} />
        ) : logs.length === 0 ? (
          <ExperienceState kind="empty" title="기록된 감사 로그가 없습니다" description="기록된 감사 로그가 없습니다." />
        ) : (
          <div style={{ background: "var(--admin-card)", border: "1px solid var(--admin-card-border)", borderRadius: "8px", overflowX: "auto" }}>
            <table style={{ width: "100%", minWidth: "640px", borderCollapse: "collapse", fontSize: "13px", textAlign: "left" }}>
              <thead>
                <tr style={{ backgroundColor: "var(--admin-bg)", borderBottom: "1px solid var(--admin-card-border)", color: "var(--admin-text-muted)", fontSize: "12px" }}>
                  <th style={{ padding: "10px 14px" }}>일시</th>
                  <th style={{ padding: "10px 14px" }}>작업자</th>
                  <th style={{ padding: "10px 14px" }}>액션</th>
                  <th style={{ padding: "10px 14px" }}>대상</th>
                  <th style={{ padding: "10px 14px" }}>상세 (before/after)</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} style={{ borderBottom: "1px solid var(--admin-bg)" }}>
                    <td style={{ padding: "10px 14px", color: "var(--admin-text-muted)", whiteSpace: "nowrap" }}>{fmtKst(log.createdAt)}</td>
                    <td data-user-content style={{ padding: "10px 14px", fontWeight: 600, color: "var(--admin-text-main)" }}>{log.actorEmail || log.actorId}</td>
                    <td style={{ padding: "10px 14px" }}>
                      <span
                        title={log.action}
                        style={{ display: "inline-block", padding: "2px 8px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, background: "var(--admin-bg)", color: "var(--admin-accent-text)", border: "1px solid var(--admin-card-border)" }}
                      >
                        {auditActionLabel(log.action)}
                      </span>
                    </td>
                    <td style={{ padding: "10px 14px", color: "var(--admin-text-main)" }}>
                      <span>{auditEntityLabel(log.entityType)}</span>
                      {log.entityLabel ? <span data-user-content>{` · ${log.entityLabel}`}</span> : null}
                      {log.entityId ? <span data-user-content>{` (${log.entityId.slice(0, 8)})`}</span> : null}
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <button
                        type="button"
                        onClick={() => setExpandedRow(expandedRow === log.id ? null : log.id)}
                        style={{ border: "none", background: "transparent", color: "var(--admin-accent-text)", fontSize: "12px", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "2px", fontWeight: 600 }}
                      >
                        {expandedRow === log.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />} 상세 데이터
                      </button>
                      {expandedRow === log.id && (
                        <div style={{ marginTop: "6px", background: "var(--admin-bg)", padding: "8px", borderRadius: "6px", fontSize: "11px", fontFamily: "monospace", overflowX: "auto" }}>
                          {Boolean(log.beforeJson) && <div><strong>[Before]</strong> {JSON.stringify(log.beforeJson)}</div>}
                          <div><strong>[After]</strong> {JSON.stringify(log.afterJson ?? {})}</div>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {hasMore && (
              <div style={{ textAlign: "center", padding: "8px 0", borderTop: "1px solid var(--admin-card-border)" }}>
                <Button variant="outline" size="sm" onClick={loadMore} disabled={loadingMore}>{AUDIT_LOG_TEXT.loadMore}</Button>
              </div>
            )}
          </div>
        )}
      </main>
    </AdminShell>
  );
}

export default function AdminAuditLogs() {
  return (
    <AdminProtected minRole="manager">
      <AuditViewer />
    </AdminProtected>
  );
}
