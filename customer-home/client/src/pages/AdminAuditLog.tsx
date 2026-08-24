import { useState } from "react";
import { ClipboardList, Search, Download, ShieldCheck, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import AdminShell from "./AdminShell";
import { AdminProtected } from "./AdminAuth";
import "./AdminAuditLog.css";

function AuditContent() {
  const [actorId, setActorId] = useState("");
  const [entityType, setEntityType] = useState("all");
  const [action, setAction] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const query = trpc.adminOps.auditLogs.useQuery(
    {
      actorId: actorId || undefined,
      entityType: entityType === "all" ? undefined : entityType,
      action: action === "all" ? undefined : action,
      from: from ? new Date(`${from}T00:00:00.000Z`).toISOString() : undefined,
      to: to ? new Date(`${to}T23:59:59.999Z`).toISOString() : undefined,
      limit: from || to || actorId ? 5000 : 200,
    },
    { retry: false }
  );

  const exportCsv = () => {
    const rows = query.data ?? [];
    const csv = [
      ["시간", "운영자", "작업", "대상", "변경 내용"],
      ...rows.map((log) => [
        new Date(log.createdAt).toISOString(),
        log.actorEmail ?? log.actorId,
        log.action,
        `${log.entityType}:${log.entityId ?? ""}`,
        JSON.stringify(log.afterJson ?? {}),
      ]),
    ].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");

    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-log-${from || "all"}-${to || "all"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const logs = query.data ?? [];

  return (
    <AdminShell eyebrow="GOVERNANCE" title="감사 로그">
      <section className="admin-audit-page">
        <header className="admin-audit-header">
          <div>
            <span className="admin-section-label">WORM AUDIT TRAIL</span>
            <h1>시스템 보안 감사 로그</h1>
            <p>모든 관리자 작업(승인, 권한 변경, 제품 수정, 삭제)을 불변으로 추적합니다.</p>
          </div>
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={!logs.length}>
            <Download size={14} className="mr-1" /> CSV 감사 로그 내보내기
          </Button>
        </header>

        <div className="admin-audit-filters" style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "16px" }}>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ width: "140px" }} />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ width: "140px" }} />
          <div style={{ flex: 1, minWidth: "180px" }}>
            <Input value={actorId} onChange={(e) => setActorId(e.target.value)} placeholder="운영자 ID / 이메일 검색..." />
          </div>
          <select value={entityType} onChange={(e) => setEntityType(e.target.value)} style={{ padding: "6px 10px", borderRadius: "6px", border: "1px solid #d4c5b6", fontSize: "12px" }}>
            <option value="all">전체 대상</option>
            <option value="user">사용자/권한</option>
            <option value="product">제품</option>
            <option value="scene">장면</option>
            <option value="partner">파트너스</option>
          </select>
        </div>

        <div className="admin-audit-table">
          <div className="admin-audit-table-head">
            <span>일시</span>
            <span>작업자</span>
            <span>작업 구분</span>
            <span>대상</span>
            <span>상세 데이터</span>
          </div>
          {logs.map((log) => (
            <div className="admin-audit-row" key={log.id}>
              <time>{new Date(log.createdAt).toLocaleString("ko-KR")}</time>
              <strong>{log.actorEmail ?? log.actorId}</strong>
              <span className="admin-audit-badge">{log.action}</span>
              <span>{log.entityType}{log.entityId ? ` · ${log.entityId}` : ""}</span>
              <code style={{ fontSize: "11px", color: "#6b7280" }}>{JSON.stringify(log.afterJson ?? {})}</code>
            </div>
          ))}
          {!logs.length && <div className="admin-audit-empty">기록된 감사 로그가 없습니다.</div>}
        </div>
      </section>
    </AdminShell>
  );
}

export default function AdminAuditLog() {
  return (
    <AdminProtected minRole="president">
      <AuditContent />
    </AdminProtected>
  );
}
