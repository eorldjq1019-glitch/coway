import { useMemo, useState } from "react";
import { toast } from "sonner";
import { RefreshCw, RotateCcw, Tag, Timer, XCircle, MessageSquare, Send, Clock, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import AdminShell from "./AdminShell";
import { getStoredCatalog, initialCatalog, saveStoredCatalog } from "@/lib/adminCatalog";
import "./AdminOperationsMonitor.css";

export default function AdminOperationsMonitor() {
  return <MonitorContent />;
}

function MonitorContent() {
  const [reschedule, setReschedule] = useState<Record<string, string>>({});
  const [selectedTag, setSelectedTag] = useState("");
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [note, setNote] = useState("");

  const publications = trpc.adminOps.scheduledPublications.useQuery(undefined, { retry: false });
  const tags = trpc.adminOps.tags.useQuery(undefined, { retry: false });
  const usage = trpc.adminOps.tagUsage.useQuery(undefined, { retry: false });
  const notes = trpc.adminOps.operationNotes.useQuery({ entityType: "workspace", entityId: "global" }, { retry: false });
  const utils = trpc.useUtils();

  const cancel = trpc.adminOps.cancelScheduledPublication.useMutation({
    onSuccess: () => { toast.success("예약 작업을 취소했습니다."); utils.adminOps.scheduledPublications.invalidate(); },
    onError: (err) => toast.error(err.message || "요청에 실패했습니다."),
  });

  const changeTime = trpc.adminOps.reschedulePublication.useMutation({
    onSuccess: () => { toast.success("예약 시간을 변경했습니다."); utils.adminOps.scheduledPublications.invalidate(); },
    onError: (err) => toast.error(err.message || "요청에 실패했습니다."),
  });

  const addNote = trpc.adminOps.addOperationNote.useMutation({
    onSuccess: () => { setNote(""); toast.success("인계 메모가 저장되었습니다."); notes.refetch(); },
    onError: (err) => toast.error(err.message || "메모 저장 실패."),
  });

  const catalog = getStoredCatalog() ?? initialCatalog;
  const products = catalog.products;
  const activeTags = (tags.data ?? []).filter((tag) => tag.active);
  const usageRows = useMemo(() => (usage.data ?? []).map((tag) => ({ ...tag, count: products.filter((p) => p.tags?.includes(tag.slug)).length })), [usage.data, products]);

  const applyTag = () => {
    if (!selectedTag || !selectedProducts.length) return;
    const next = { ...catalog, version: catalog.version + 1, products: catalog.products.map((p) => selectedProducts.includes(p.id) ? { ...p, tags: Array.from(new Set([...(p.tags ?? []), selectedTag])) } : p) };
    saveStoredCatalog(next);
    toast.success(`${selectedProducts.length}개 제품에 태그가 일괄 적용되었습니다.`);
    setSelectedProducts([]);
  };

  return (
    <AdminShell eyebrow="OPERATIONS" title="예약·태그 운영">
      <main className="admin-operations-page">
        <header className="admin-operations-hero">
          <div>
            <span className="admin-section-label">OPERATIONAL CONTROL</span>
            <h1>지점 예약 게시 & 인계 센터</h1>
            <p>장면 자동 게시 일정과 교대 근무자 인계 메모를 관리합니다.</p>
          </div>
          <Timer size={28} color="#a25530" />
        </header>

        {/* 📢 1. 최우선 인계 메모 & 공지 포스트잇 카드 */}
        <section style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: "10px", padding: "18px 20px", marginBottom: "20px", boxShadow: "0 2px 8px rgba(217, 119, 6, 0.08)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <strong style={{ fontSize: "14px", color: "#92400e", display: "flex", alignItems: "center", gap: "6px" }}>
              <MessageSquare size={16} /> 📢 오늘 지점 인계 사항 & 업무 메모
            </strong>
            <span style={{ fontSize: "11px", color: "#b45309" }}>총 {notes.data?.length ?? 0}건 등록됨</span>
          </div>
          <div style={{ display: "flex", gap: "8px", marginBottom: "12px" }}>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="다음 교대자/당직자에게 남길 인계 사항을 입력하세요..." style={{ background: "#fff" }} />
            <Button size="sm" style={{ background: "#d97706", color: "#fff" }} disabled={!note.trim() || addNote.isPending} onClick={() => addNote.mutate({ entityType: "workspace", entityId: "global", body: note.trim() })}>
              <Send size={13} className="mr-1" /> 메모 등록
            </Button>
          </div>
          <div style={{ maxHeight: "120px", overflowY: "auto", display: "grid", gap: "6px" }}>
            {notes.data?.map((item) => (
              <div key={item.id} style={{ background: "#fff", padding: "8px 12px", borderRadius: "6px", border: "1px solid #fef3c7", fontSize: "12px" }}>
                <strong style={{ color: "#78350f" }}>{item.authorId || "운영자"}</strong> · <small style={{ color: "#a1a1aa" }}>{new Date(item.createdAt).toLocaleString("ko-KR")}</small>
                <p style={{ margin: "2px 0 0", color: "#451a03" }}>{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 2. 예약 작업 관리 그리드 */}
        <section className="admin-ops-grid">
          <article className="admin-ops-card admin-ops-wide">
            <div className="admin-ops-card-heading">
              <div><span className="admin-section-label">SCHEDULED JOBS</span><h2>장면 예약 작업</h2></div>
              <Button variant="outline" size="sm" onClick={() => publications.refetch()}><RefreshCw size={14} /> 새로고침</Button>
            </div>
            <div className="admin-ops-table">
              {publications.data?.length ? (
                publications.data.map((item) => (
                  <div className="admin-ops-row" key={item.taskUid}>
                    <div><strong>{item.sceneId}</strong><small>{new Date(item.publishAt).toLocaleString("ko-KR")}</small></div>
                    <span className={`admin-status status-${item.status}`}>{item.status}</span>
                    <div className="admin-ops-row-actions">
                      <Button variant="ghost" size="sm" onClick={() => cancel.mutate({ taskUid: item.taskUid })}><XCircle size={14} /> 취소</Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="admin-ops-empty">예약된 작업이 없습니다.</div>
              )}
            </div>
          </article>

          {/* 3. 태그 일괄 적용 */}
          <article className="admin-ops-card admin-ops-wide">
            <div className="admin-ops-card-heading"><div><span className="admin-section-label">BULK TAGGING</span><h2>제품 태그 일괄 부여</h2></div></div>
            <div className="admin-bulk-tag-toolbar">
              <select value={selectedTag} onChange={(e) => setSelectedTag(e.target.value)} style={{ padding: "6px 10px", borderRadius: "6px", border: "1px solid #d4c5b6" }}>
                <option value="">부여할 태그 선택</option>
                {activeTags.map((t) => <option key={t.slug} value={t.slug}>{t.label}</option>)}
              </select>
              <Button onClick={applyTag} disabled={!selectedTag || !selectedProducts.length} size="sm">선택 {selectedProducts.length}개 제품에 적용</Button>
            </div>
          </article>
        </section>
      </main>
    </AdminShell>
  );
}
