import { useState } from "react";
import AdminShell from "./AdminShell";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { toast } from "sonner";
import { useUndoableAction } from "@/hooks/useUndoableAction";
import { P3_TEXT } from "@/lib/p3Text";
import { ShieldAlert, Download, UserX } from "lucide-react";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";
import "./AdminMarketingConsents.css";

export default function AdminMarketingConsents() {
  const { t } = useI18n();
  const [source, setSource] = useState<"all" | "customer" | "partner">("all");
  const [renewalOnly, setRenewalOnly] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [optOutTarget, setOptOutTarget] = useState<{ id: string; name: string } | null>(null);
  const [optOutReason, setOptOutReason] = useState("");
  const [exportModal, setExportModal] = useState(false);
  const [exportReason, setExportReason] = useState("");

  const me = trpc.admin.me.useQuery();
  const isPresident = ["president", "super_admin"].includes(me.data?.role ?? "");
  const utils = trpc.useUtils();
  const { schedule } = useUndoableAction();

  const listQuery = trpc.marketingConsents.list.useInfiniteQuery(
    { source, needsRenewal: renewalOnly ? true : undefined, limit: 100 },
    { getNextPageParam: (p) => p.nextCursor ?? undefined },
  );

  const exportMutation = trpc.marketingConsents.exportCsv.useMutation({
    onSuccess: (res) => {
      const blob = new Blob([res.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.fileName;
      a.click();
      URL.revokeObjectURL(url);
      setExportModal(false);
      setExportReason("");
      toast.success(t("admin.marketing.exportSuccess", { defaultValue: "CSV 내보내기가 완료되었습니다." }));
    },
    onError: (err) => toast.error(err.message),
  });

  const optOutMutation = trpc.marketingConsents.optOut.useMutation({
    onSuccess: () => {
      toast.success(t("admin.marketing.optOutSuccess", { defaultValue: "수신거부 처리가 완료되었습니다." }));
      setOptOutTarget(null);
      setOptOutReason("");
      utils.marketingConsents.list.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const items = listQuery.data?.pages.flatMap((p) => p.items) ?? [];
  const toggleSelectAll = () => {
    setSelectedIds(selectedIds.length === items.length ? [] : items.map((i) => i.id));
  };
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <AdminShell eyebrow="MARKETING CONSENTS" title="마케팅 수신 동의자 관리">
      <div className="admin-marketing-consents">
        <div className="amc-notice-box">
          <ShieldAlert size={20} className="shrink-0 text-[var(--admin-success-text)]" />
          <span>
            {t("admin.marketing.notice", {
              defaultValue: "광고성 정보 전송 시 전송자 표기 및 수신거부 방법을 지켜야 합니다. 동의 후 2년마다 재확인이 필요합니다.",
            })}
          </span>
        </div>

        <div className="amc-filters">
          <div className="amc-filter-group">
            <button type="button" className={`amc-filter-chip ${source === "all" ? "active" : ""}`} onClick={() => setSource("all")}>전체 출처</button>
            <button type="button" className={`amc-filter-chip ${source === "customer" ? "active" : ""}`} onClick={() => setSource("customer")}>고객 상담</button>
            <button type="button" className={`amc-filter-chip ${source === "partner" ? "active" : ""}`} onClick={() => setSource("partner")}>파트너 지원</button>
          </div>
          <button type="button" className={`amc-filter-chip ${renewalOnly ? "active" : ""}`} onClick={() => setRenewalOnly(!renewalOnly)}>
            ⚠️ 재동의 필요(2년 경과)
          </button>
        </div>

        <div className="amc-actions">
          <div>
            <span className="text-xs text-[var(--admin-text-muted)]">{selectedIds.length}건 선택됨 (총 {listQuery.hasNextPage ? `${items.length}+` : items.length}명)</span>
            <div style={{ fontSize: "11px", color: "var(--admin-text-muted)", marginTop: "2px" }}>
              이 목록은 마케팅 수신에 동의한 고객만 표시됩니다.
            </div>
          </div>
          {isPresident && (
            <button
              type="button"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--admin-accent)] text-[var(--admin-on-accent)] rounded text-xs font-medium hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
              disabled={items.length === 0}
              onClick={() => setExportModal(true)}
            >
              <Download size={13} /> {selectedIds.length === 0 ? CONFIRM_TEXT.marketingCsvAll : CONFIRM_TEXT.marketingCsvSelected(selectedIds.length)}
            </button>
          )}
        </div>

        {listQuery.isLoading ? (
          <ExperienceState kind="loading" title="마케팅 동의자 불러오는 중" description="마케팅 수신 동의자 목록을 불러오고 있습니다..." />
        ) : listQuery.isError ? (
          <ExperienceState kind="error" title={ADMIN_STATE_TEXT.loadFailTitle} description={ADMIN_STATE_TEXT.loadFailDesc} actionLabel={ADMIN_STATE_TEXT.retry} onAction={() => listQuery.refetch()} />
        ) : items.length === 0 ? (
          <ExperienceState kind="empty" title="마케팅 동의자가 없습니다" description="마케팅 동의자가 없습니다." />
        ) : (
          <div className="amc-table-wrapper">
            <table className="amc-table admin-mtable">
              <thead>
                <tr>
                  <th style={{ width: 40 }}><input type="checkbox" checked={items.length > 0 && selectedIds.length === items.length} onChange={toggleSelectAll} /></th>
                  <th>이름</th>
                  <th>연락처(마스킹)</th>
                  <th>출처</th>
                  <th>동의일시</th>
                  <th>마케팅 수신 동의</th>
                  <th>상태</th>
                  <th>최근 연락</th>
                  <th style={{ width: 90 }}>작업</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id}>
                    <td data-label=""><input type="checkbox" checked={selectedIds.includes(row.id)} onChange={() => toggleSelect(row.id)} /></td>
                    <td data-label="이름" className="font-medium text-[var(--admin-text-main)]">{row.name}</td>
                    <td data-label="연락처(마스킹)" className="font-mono text-[var(--admin-text-muted)]">{row.phone}</td>
                    <td data-label="출처"><span className={`amc-badge ${row.source === "partner" ? "amc-badge-partner" : "amc-badge-customer"}`}>{row.source === "partner" ? "파트너" : "고객"}</span></td>
                    <td data-label="동의일시" className="text-[var(--admin-text-muted)]">{row.marketingConsentAt}</td>
                    <td data-label="마케팅 수신 동의"><span className="text-[var(--admin-success-text)] font-semibold">동의</span></td>
                    <td data-label="상태">{row.needsRenewal ? <span className="amc-badge amc-badge-renewal">재동의 필요</span> : <span className="text-[var(--admin-success-text)] text-xs">유효</span>}</td>
                    <td data-label="최근 연락" className="text-[var(--admin-text-muted)]">{row.lastContactedAt}</td>
                    <td data-label="작업">
                      <button type="button" className="text-xs text-[var(--admin-danger-text)] hover:underline flex items-center gap-1" onClick={() => setOptOutTarget({ id: row.id, name: row.name })}>
                        <UserX size={12} /> 철회
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(listQuery.hasNextPage || items.length >= 100) && (
              <div data-testid="marketing-limit-text" style={{ textAlign: "center", padding: "8px 0", fontSize: "12px", color: "var(--admin-text-muted)", borderTop: "1px solid var(--admin-card-border, #334155)" }}>
                {t("marketing.loadedCount", { count: items.length, defaultValue: "불러온 {{count}}명" })}
                {listQuery.hasNextPage && (
                  <button type="button" className="amc-filter-chip" style={{ marginLeft: 8 }} disabled={listQuery.isFetchingNextPage} onClick={() => listQuery.fetchNextPage()}>
                    {t("marketing.loadMore", { defaultValue: "더 보기" })}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {exportModal && (
          <div className="amc-modal-overlay">
            <div className="amc-modal">
              <h3 className="text-base font-bold text-[var(--admin-text-main)] mb-2">CSV 내보내기 사유 입력</h3>
              <p className="text-xs text-[var(--admin-text-muted)] mb-4">개인정보보호법에 따라 사유를 감사 로그에 기록합니다.</p>
              <input type="text" className="w-full border border-[var(--admin-card-border)] bg-[var(--admin-bg)] text-[var(--admin-text-main)] rounded p-2 text-sm mb-4" placeholder="내보내기 사유 (예: 9월 프로모션 문자 발송)" value={exportReason} onChange={(e) => setExportReason(e.target.value)} />
              <div className="flex justify-end gap-2">
                <button type="button" className="px-3 py-1.5 text-xs text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]" onClick={() => setExportModal(false)}>취소</button>
                <button type="button" className="px-3 py-1.5 text-xs bg-[var(--admin-accent)] text-[var(--admin-on-accent)] rounded disabled:opacity-50" disabled={exportReason.trim().length < 5 || exportMutation.isPending} onClick={() => exportMutation.mutate({ ids: selectedIds.length > 0 ? selectedIds : undefined, source, needsRenewal: renewalOnly ? true : undefined, reason: exportReason.trim() })}>내보내기</button>
              </div>
            </div>
          </div>
        )}

        {optOutTarget && (
          <div className="amc-modal-overlay">
            <div className="amc-modal">
              <h3 className="text-base font-bold text-[var(--admin-text-main)] mb-2">마케팅 수신거부 처리</h3>
              <p className="text-xs text-[var(--admin-text-muted)] mb-4">{optOutTarget.name}님의 동의를 철회 처리합니다.</p>
              <input type="text" className="w-full border border-[var(--admin-card-border)] bg-[var(--admin-bg)] text-[var(--admin-text-main)] rounded p-2 text-sm mb-4" placeholder="철회 사유 (예: 유선 요청)" value={optOutReason} onChange={(e) => setOptOutReason(e.target.value)} />
              <div className="flex justify-end gap-2">
                <button type="button" className="px-3 py-1.5 text-xs text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]" onClick={() => setOptOutTarget(null)}>취소</button>
                <button type="button" className="px-3 py-1.5 text-xs bg-[var(--admin-danger)] text-[var(--admin-on-accent)] rounded disabled:opacity-50" disabled={optOutReason.trim().length < 2 || optOutMutation.isPending} onClick={() => { const { id, name } = optOutTarget, reason = optOutReason.trim(); setOptOutTarget(null); setOptOutReason(""); schedule(() => optOutMutation.mutate({ id, reason }), { message: P3_TEXT.optOutPending(name), undoLabel: P3_TEXT.undo }); }}>수신거부 확정</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}