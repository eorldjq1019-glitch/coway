import { useState } from "react";
import { ClipboardList, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  const query = trpc.adminOps.auditLogs.useQuery({ actorId: actorId || undefined, entityType: entityType === "all" ? undefined : entityType, action: action === "all" ? undefined : action, from: from ? new Date(`${from}T00:00:00.000Z`).toISOString() : undefined, to: to ? new Date(`${to}T23:59:59.999Z`).toISOString() : undefined, limit: 200 }, { retry: false });
  const exportCsv = () => { const rows = query.data ?? []; const csv = [["시간","운영자","작업","대상","변경 내용"], ...rows.map((log) => [new Date(log.createdAt).toISOString(), log.actorEmail ?? log.actorId, log.action, `${log.entityType}:${log.entityId ?? ""}`, JSON.stringify(log.afterJson ?? {})])].map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n"); const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }); const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = `audit-log-${from || "all"}-${to || "all"}.csv`; anchor.click(); URL.revokeObjectURL(url); };
  return <AdminShell eyebrow="GOVERNANCE" title="감사 로그"><section className="admin-audit-page"><header className="admin-audit-header"><div><span className="admin-section-label">AUDIT TRAIL</span><h1>운영 변경 이력</h1><p>관리자 작업을 서버에 기록하고 변경 전후 맥락을 추적합니다.</p></div><ClipboardList size={28} /></header><div className="admin-audit-filters"><label><span>시작일</span><Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="감사 로그 시작일" /></label><label><span>종료일</span><Input type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="감사 로그 종료일" /></label><Button variant="outline" onClick={exportCsv} disabled={!query.data?.length}>CSV 내보내기</Button><label><Search size={15} /><Input value={actorId} onChange={(event) => setActorId(event.target.value)} placeholder="운영자 ID 검색" aria-label="운영자 ID 검색" /></label><Select value={entityType} onValueChange={setEntityType}><SelectTrigger><SelectValue placeholder="대상" /></SelectTrigger><SelectContent><SelectItem value="all">전체 대상</SelectItem><SelectItem value="scene">장면</SelectItem><SelectItem value="tag">태그</SelectItem><SelectItem value="product">제품</SelectItem></SelectContent></Select><Select value={action} onValueChange={setAction}><SelectTrigger><SelectValue placeholder="작업" /></SelectTrigger><SelectContent><SelectItem value="all">전체 작업</SelectItem><SelectItem value="scene_order.update">순서 저장</SelectItem><SelectItem value="scene_order.publish">게시</SelectItem><SelectItem value="tag.create">태그 생성</SelectItem><SelectItem value="tag.update">태그 수정</SelectItem></SelectContent></Select></div><div className="admin-audit-table"><div className="admin-audit-table-head"><span>시간</span><span>운영자</span><span>작업</span><span>대상</span><span>변경 내용</span></div>{query.data?.length ? query.data.map((log) => <div className="admin-audit-row" key={log.id}><time>{new Date(log.createdAt).toLocaleString("ko-KR")}</time><strong>{log.actorEmail ?? log.actorId}</strong><span className="admin-audit-badge">{log.action}</span><span>{log.entityType}{log.entityId ? ` · ${log.entityId}` : ""}</span><code>{JSON.stringify(log.afterJson ?? {})}</code></div>) : <div className="admin-audit-empty">조건에 맞는 감사 로그가 없습니다.</div>}</div></section></AdminShell>;
}
export default function AdminAuditLog() { return <AdminProtected><AuditContent /></AdminProtected>; }
