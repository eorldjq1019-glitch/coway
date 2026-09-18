import { useState } from "react";
import { ShieldCheck, Search, Download, RefreshCw, ChevronDown, ChevronUp, Lock } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import AdminShell from "./AdminShell";
import { AdminProtected } from "./AdminAuth";
import { useI18n } from "@/lib/i18n/useI18n";
import { toast } from "sonner";
import { fmtKst, kstDayRangeIso } from "@/lib/adminDate";

const ACTION_OPTIONS = [
  { value: "all", label: "전체 액션" },
  { value: "phone_unmasked", label: "번호 마스킹 해제 (phone_unmasked)" },
  { value: "role.update", label: "역할 권한 변경 (role.update)" },
  { value: "lead.delete", label: "리드/고객 삭제 (lead.delete)" },
  { value: "auth.login", label: "로그인 (auth.login)" },
  { value: "auth.logout", label: "로그아웃 (auth.logout)" },
  { value: "partner.approve", label: "파트너 승인 (partner.approve)" },
  { value: "partner.reject", label: "파트너 거절 (partner.reject)" },
  { value: "lock.steal", label: "락 강제 해제 (lock.steal)" },
  { value: "product.upsert", label: "제품 등록/수정 (product.upsert)" },
];

function AuditViewer() {
  const { t } = useI18n();
  const [actorId, setActorId] = useState("");
  const [action, setAction] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const LIMIT = 100;
  const kstRange = kstDayRangeIso(from, to);
  const query = trpc.auditLogs.list.useQuery(
    {
      actorId: actorId || undefined,
      action: action === "all" ? undefined : action,
      from: kstRange.from,
      to: kstRange.to,
      limit: LIMIT,
    },
    { retry: false }
  );

  const logs = query.data ?? [];

  const meQuery = trpc.admin?.me?.useQuery ? trpc.admin.me.useQuery() : ({ data: null } as any);
  const isSuperAdmin = meQuery.data?.role === "super_admin";

  const exportCsvMutation = trpc.auditLogs?.exportCsv?.useMutation
    ? trpc.auditLogs.exportCsv.useMutation({
        onSuccess: (data: any) => {
          const blob = new Blob([data.csv || data.csvContent], { type: "text/csv;charset=utf-8;" });
          const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: data.fileName || "audit-logs.csv" });
          a.click();
          URL.revokeObjectURL(a.href);
        },
        onError: (e: any) => toast.error(e.message),
      })
    : null;

  const handleServerExportCsv = () => {
    exportCsvMutation?.mutate({
      from: kstRange.from,
      to: kstRange.to,
      action: action === "all" ? undefined : action,
    });
  };

  const handleExportCsv = () => {
    const csvHeader = "\uFEFF일시,작업자ID,이메일,액션,대상종류,대상ID,변경전데이터,변경후데이터\n";
    const rows = logs.map((l) => {
      const time = new Date(l.createdAt).toISOString();
      const before = JSON.stringify(l.beforeJson ?? "").replace(/"/g, '""');
      const after = JSON.stringify(l.afterJson ?? "").replace(/"/g, '""');
      return `"${time}","${l.actorId}","${l.actorEmail ?? ""}","${l.action}","${l.entityType}","${l.entityId ?? ""}","${before}","${after}"`;
    });
    const blob = new Blob([csvHeader + rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `coway-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell eyebrow="SECURITY GOVERNANCE" title="감사 로그 뷰어">
      <main style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--admin-accent-text)" }}>WORM IMMUTABLE AUDIT TRAIL</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "2px 8px", background: "var(--admin-bg)", border: "1px solid #bbf7d0", borderRadius: "6px", fontSize: "11px", fontWeight: 700, color: "var(--admin-success-text)" }}>
                <Lock size={11} /> 수정·삭제 불가 (불변 로그)
              </span>
            </div>
            <h1 style={{ fontSize: "20px", fontWeight: 800, margin: 0, color: "var(--admin-text-main)" }}>시스템 보안 감사 로그</h1>
            <p style={{ fontSize: "13px", color: "var(--admin-text-muted)", margin: "2px 0 0" }}>권한 변경, 강제 락 해제, 파트너스 승인 등 전사 관리자 이력을 WORM 규격으로 추적합니다.</p>
          </div>

          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <Button variant="outline" size="sm" onClick={() => query.refetch()} disabled={query.isFetching}>
              <RefreshCw size={13} className={query.isFetching ? "animate-spin mr-1" : "mr-1"} /> 새로고침
            </Button>
            {isSuperAdmin && (
              <Button size="sm" onClick={handleServerExportCsv} disabled={!exportCsvMutation || exportCsvMutation.isPending} style={{ backgroundColor: "var(--admin-accent-text)", color: "#fff" }}>
                <Download size={13} className="mr-1" /> {t("admin.auditLogs.exportCsv")}
              </Button>
            )}
            <Button size="sm" onClick={handleExportCsv} disabled={!logs.length} style={{ backgroundColor: "var(--admin-accent-text)", color: "#fff" }}>
              <Download size={13} className="mr-1" /> 법적 소명용 CSV 다운로드
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div style={{ background: "var(--admin-card)", border: "1px solid var(--admin-card-border)", borderRadius: "8px", padding: "12px 16px", display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ width: "140px", height: "34px", fontSize: "12px" }} />
          <span style={{ color: "var(--admin-text-muted)" }}>~</span>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ width: "140px", height: "34px", fontSize: "12px" }} />
          <div style={{ position: "relative", flex: 1, minWidth: "200px" }}>
            <Search size={14} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "var(--admin-text-muted)" }} />
            <Input value={actorId} onChange={(e) => setActorId(e.target.value)} placeholder="작업자 ID(actor) / 이메일 검색..." style={{ paddingLeft: "30px", height: "34px", fontSize: "13px" }} />
          </div>
          <select value={action} onChange={(e) => setAction(e.target.value)} style={{ height: "34px", borderRadius: "6px", border: "1px solid #d1d5db", padding: "0 10px", fontSize: "12px", background: "var(--admin-card)" }}>
            {ACTION_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        {/* Logs Table */}
        <div style={{ background: "var(--admin-card)", border: "1px solid var(--admin-card-border)", borderRadius: "8px", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px", textAlign: "left" }}>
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
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: "32px 0", color: "var(--admin-text-muted)" }}>
                    기록된 감사 로그가 없습니다.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} style={{ borderBottom: "1px solid var(--admin-bg)" }}>
                    <td style={{ padding: "10px 14px", color: "var(--admin-text-muted)", whiteSpace: "nowrap" }}>
                      {fmtKst(log.createdAt)}
                    </td>
                    <td style={{ padding: "10px 14px", fontWeight: 600, color: "var(--admin-text-main)" }}>
                      {log.actorEmail || log.actorId}
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, background: "var(--admin-bg)", color: "var(--admin-accent-text)", border: "1px solid #f2e1d7" }}>
                        {log.action}
                      </span>
                    </td>
                    <td style={{ padding: "10px 14px", color: "var(--admin-text-main)" }}>
                      {log.entityType}{log.entityId ? ` · ${log.entityId}` : ""}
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
                ))
              )}
            </tbody>
          </table>
          {logs.length >= LIMIT && (
            <div style={{ textAlign: "center", padding: "8px 0", fontSize: "12px", color: "var(--admin-text-muted)", borderTop: "1px solid var(--admin-card-border)" }}>
              <span style={{ display: "inline-block", background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)", borderRadius: "10px", padding: "2px 10px", fontWeight: 700 }}>
                100+
              </span>{" "}
              조회 결과가 {LIMIT}건 이상입니다. 날짜 범위를 좁혀 검색하세요.
            </div>
          )}
        </div>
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
