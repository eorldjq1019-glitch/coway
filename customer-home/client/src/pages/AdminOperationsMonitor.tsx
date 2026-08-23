import { useMemo, useState } from "react";
import { toast } from "sonner";
import { RefreshCw, RotateCcw, Tag, Timer, XCircle } from "lucide-react";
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
  const [message, setMessage] = useState("");
  const [note, setNote] = useState("");
  const publications = trpc.adminOps.scheduledPublications.useQuery(undefined, { retry: false });
  const runs = trpc.adminOps.scheduledRuns.useQuery(undefined, { retry: false });
  const tags = trpc.adminOps.tags.useQuery(undefined, { retry: false });
  const usage = trpc.adminOps.tagUsage.useQuery(undefined, { retry: false });
  const notifications = trpc.adminOps.notifications.useQuery(undefined, { retry: false });
  const versions = trpc.adminOps.publicationVersions.useQuery(undefined, { retry: false });
  const notes = trpc.adminOps.operationNotes.useQuery({ entityType: "workspace", entityId: "global" }, { retry: false });
  const utils = trpc.useUtils();
  const cancel = trpc.adminOps.cancelScheduledPublication.useMutation({ onSuccess: () => { setMessage("예약 작업을 취소했습니다."); utils.adminOps.scheduledPublications.invalidate(); }, onError: (error) => toast.error(error.message || "요청에 실패했습니다. 잠시 후 다시 시도해 주세요.") });
  const changeTime = trpc.adminOps.reschedulePublication.useMutation({ onSuccess: () => { setMessage("예약 시간을 변경했습니다."); utils.adminOps.scheduledPublications.invalidate(); }, onError: (error) => toast.error(error.message || "요청에 실패했습니다. 잠시 후 다시 시도해 주세요.") });
  const retry = trpc.adminOps.retryScheduledPublication.useMutation({ onSuccess: () => { setMessage("실패 작업을 재시도 예약했습니다."); utils.adminOps.scheduledPublications.invalidate(); }, onError: (error) => toast.error(error.message || "요청에 실패했습니다. 잠시 후 다시 시도해 주세요.") });
  const addNote = trpc.adminOps.addOperationNote.useMutation({ onSuccess: () => { setNote(""); setMessage("운영 메모를 저장했습니다."); notes.refetch(); }, onError: (error) => toast.error(error.message || "요청에 실패했습니다. 잠시 후 다시 시도해 주세요.") });
  const readNotification = trpc.adminOps.readNotification.useMutation({ onSuccess: () => { utils.adminOps.notifications.invalidate(); }, onError: (error) => toast.error(error.message || "요청에 실패했습니다. 잠시 후 다시 시도해 주세요.") });
  const catalog = getStoredCatalog() ?? initialCatalog;
  const products = catalog.products;
  const activeTags = (tags.data ?? []).filter((tag) => tag.active);
  const usageRows = useMemo(() => (usage.data ?? []).map((tag) => ({ ...tag, count: products.filter((product) => product.tags?.includes(tag.slug)).length })), [usage.data, products]);

  const applyTag = () => {
    if (!selectedTag || !selectedProducts.length) return;
    const next = { ...catalog, version: catalog.version + 1, products: catalog.products.map((product) => selectedProducts.includes(product.id) ? { ...product, tags: Array.from(new Set([...(product.tags ?? []), selectedTag])) } : product) };
    saveStoredCatalog(next);
    setMessage(`${selectedProducts.length}개 제품에 태그를 적용했습니다.`);
    setSelectedProducts([]);
  };

  return <AdminShell eyebrow="OPERATIONS" title="예약·태그 운영"><main className="admin-operations-page"><header className="admin-operations-hero"><div><span className="admin-section-label">CONTROL CENTER</span><h1>예약 게시 모니터링</h1><p>예약 작업의 일정·상태·실행 이력을 한 곳에서 관리합니다.</p></div><Timer size={28} /></header>{message && <div className="admin-ops-toast">{message}</div>}<section className="admin-ops-grid"><article className="admin-ops-card admin-ops-wide"><div className="admin-ops-card-heading"><div><span className="admin-section-label">SCHEDULED PUBLICATIONS</span><h2>예약 작업</h2></div><Button variant="outline" size="sm" onClick={() => publications.refetch()}><RefreshCw size={14} /> 새로고침</Button></div><div className="admin-ops-table">{publications.data?.length ? publications.data.map((item) => <div className="admin-ops-row" key={item.taskUid}><div><strong>{item.sceneId}</strong><small>{new Date(item.publishAt).toLocaleString("ko-KR")} · {item.timezone}</small></div><span className={`admin-status status-${item.status}`}>{item.status}</span><div className="admin-ops-row-actions">{item.status === "scheduled" && <><Input type="datetime-local" value={reschedule[item.taskUid] ?? ""} onChange={(event) => setReschedule((current) => ({ ...current, [item.taskUid]: event.target.value }))} aria-label="예약 시간 변경" /><Button variant="outline" size="sm" disabled={!reschedule[item.taskUid]} onClick={() => changeTime.mutate({ taskUid: item.taskUid, publishAt: new Date(reschedule[item.taskUid]).toISOString(), timezone: item.timezone })}>변경</Button><Button variant="ghost" size="sm" onClick={() => cancel.mutate({ taskUid: item.taskUid })}><XCircle size={14} /> 취소</Button></>}{item.status === "failed" && <Button size="sm" onClick={() => retry.mutate({ taskUid: item.taskUid })}><RotateCcw size={14} /> 재시도</Button>}</div></div>) : <div className="admin-ops-empty">예약된 작업이 없습니다.</div>}</div></article><article className="admin-ops-card"><div className="admin-ops-card-heading"><div><span className="admin-section-label">EXECUTION HISTORY</span><h2>실행 이력</h2></div></div><div className="admin-run-list">{runs.data?.length ? runs.data.map((run) => <div className="admin-run-row" key={run.id}><span className={`admin-status status-${run.status}`}>{run.status}</span><div><strong>{run.sceneId}</strong><small>시도 {run.attempt} · {new Date(run.startedAt).toLocaleString("ko-KR")}</small></div>{run.errorMessage && <code>{run.errorMessage}</code>}</div>) : <div className="admin-ops-empty">아직 실행 이력이 없습니다.</div>}</div></article><article className="admin-ops-card"><div className="admin-ops-card-heading"><div><span className="admin-section-label">TAG INTELLIGENCE</span><h2>태그 사용 빈도</h2></div><Tag size={20} /></div><div className="admin-tag-usage-list">{usageRows.map((tag) => <div key={tag.slug}><span>{tag.label}</span><strong>{tag.count}개</strong><i><em style={{ width: `${Math.min(100, tag.count * 18)}%` }} /></i></div>)}</div></article><article className="admin-ops-card admin-ops-wide"><div className="admin-ops-card-heading"><div><span className="admin-section-label">BULK TAGGING</span><h2>제품 태그 일괄 적용</h2></div></div><div className="admin-bulk-tag-toolbar"><select value={selectedTag} onChange={(event) => setSelectedTag(event.target.value)} aria-label="적용할 태그"><option value="">태그 선택</option>{activeTags.map((tag) => <option value={tag.slug} key={tag.slug}>{tag.label}</option>)}</select><Button onClick={applyTag} disabled={!selectedTag || !selectedProducts.length}>선택 제품에 적용</Button><span>{selectedProducts.length}개 선택</span></div><div className="admin-bulk-product-grid">{products.map((product) => <label key={product.id} className={selectedProducts.includes(product.id) ? "is-selected" : ""}><input type="checkbox" checked={selectedProducts.includes(product.id)} onChange={() => setSelectedProducts((current) => current.includes(product.id) ? current.filter((id) => id !== product.id) : [...current, product.id])} /><span><strong>{product.name}</strong><small>{product.category}</small></span></label>)}</div></article><article className="admin-ops-card"><div className="admin-ops-card-heading"><div><span className="admin-section-label">COLLABORATION</span><h2>운영 인계 메모</h2></div></div><div className="admin-note-compose"><textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="다음 운영자에게 남길 메모를 작성하세요." aria-label="운영 인계 메모" /><Button size="sm" disabled={!note.trim() || addNote.isPending} onClick={() => addNote.mutate({ entityType: "workspace", entityId: "global", body: note.trim() })}>메모 저장</Button></div><div className="admin-note-list">{notes.data?.map((item) => <div key={item.id}><strong>{item.authorId}</strong><small>{new Date(item.createdAt).toLocaleString("ko-KR")}</small><p>{item.body}</p></div>)}</div></article><article className="admin-ops-card"><div className="admin-ops-card-heading"><div><span className="admin-section-label">NOTIFICATIONS</span><h2>운영 알림</h2></div></div><div className="admin-notification-list">{notifications.data?.length ? notifications.data.slice(0, 6).map((item) => <div key={item.id} className={item.readAt ? "is-read" : "is-unread"} onClick={() => { if (!item.readAt) { readNotification.mutate({ id: item.id }); } }} style={!item.readAt ? { cursor: "pointer" } : undefined}><strong>{item.title}</strong><small>{item.message}</small></div>) : <div className="admin-ops-empty">새로운 운영 알림이 없습니다.</div>}</div></article><article className="admin-ops-card"><div className="admin-ops-card-heading"><div><span className="admin-section-label">PUBLISH VERSIONS</span><h2>게시 버전</h2></div></div><div className="admin-version-list">{versions.data?.length ? versions.data.slice(0, 8).map((item) => <div key={item.id}><span>v{item.versionNo}</span><strong>{item.sceneId}</strong><em>{item.status}</em></div>) : <div className="admin-ops-empty">저장된 게시 버전이 없습니다.</div>}</div></article></section></main></AdminShell>;
}
