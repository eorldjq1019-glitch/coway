import React, { useState, useMemo, useEffect } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, UserCheck, Calendar, AlertTriangle } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { fmtKst } from "@/lib/adminDate";
import { Button } from "@/components/ui/button";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { AdminLeadDetailDrawer } from "./AdminLeadDetailDrawer";
import { useI18n } from "@/lib/i18n/useI18n";

import { STAGE_LABEL_MAP } from "@/lib/adminCategoryLabels"; import { LEAD_INTAKE_TEXTS } from "@/lib/leadIntakeTexts";

const STAGE_COLORS: Record<string, string> = {
  new: "var(--admin-accent-text)",
  lead_received: "var(--admin-accent-text)",
  qualified: "var(--admin-info-text)",
  consulting: "var(--admin-warning-text)",
  quote_sent: "var(--admin-accent-text)",
  installation_review: "var(--admin-warning-text)",
  won: "var(--admin-success-text)",
  lost: "var(--admin-text-muted)",
  on_hold: "var(--admin-warning-text)",
  "submitted-to-hq": "var(--admin-info-text)",
  "hq-review": "var(--admin-info-text)",
  "contract-sent": "var(--admin-accent-text)",
  "install-scheduled": "var(--admin-warning-text)",
  installed: "var(--admin-success-text)",
  confirmed: "var(--admin-success-text)",
  expired: "var(--admin-text-muted)",
  contacted: "var(--admin-info-text)",
  scheduled: "var(--admin-warning-text)",
  completed: "var(--admin-success-text)",
  cancelled: "var(--admin-text-muted)",
  agent_pending_confirmation: "var(--admin-warning-text)",
  "remote-request": "var(--admin-info-text)",
  deleted: "var(--admin-danger-text)",
};

export const STAGE_LABELS: Record<string, { label: string; color: string }> = Object.fromEntries(
  Object.entries(STAGE_LABEL_MAP).map(([k, label]) => [k, { label, color: STAGE_COLORS[k] || "var(--admin-text-muted)" }])
);

export interface AdminCustomerTableProps {
  query?: string;
  stages?: string[];
  selectedIds?: string[];
  onToggleSelect?: (id: string, checked: boolean) => void;
}

const displayName = (item: any) => item?.customerName ?? item?.name ?? "";
const displayPhone = (item: any) => item?.phone ?? item?.customerPhone ?? "";

export function AdminCustomerTable({
  query: searchQueryInput = "",
  stages = [],
  selectedIds = [],
  onToggleSelect,
}: AdminCustomerTableProps = {}) {
  const { t } = useI18n();
  const [page, setPage] = useState(1);
  const pageSize = 12;
  const [selectedLead, setSelectedLead] = useState<any>(null);

  const [debouncedQ, setDebouncedQ] = useState("");
  const trimmedQ = searchQueryInput.trim();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(trimmedQ), 300);
    return () => clearTimeout(timer);
  }, [trimmedQ]);

  const listQuery = trpc.adminOps.consultationRequests.useQuery(undefined, { enabled: !debouncedQ });
  const searchQuery = trpc.leadSearch?.searchLeads?.useQuery
    ? trpc.leadSearch.searchLeads.useQuery(
        { q: debouncedQ, status: stages.length ? stages : undefined, limit: 200 },
        { enabled: Boolean(debouncedQ && debouncedQ.length >= 2) }
      )
    : { data: null, isLoading: false, isError: false, isFetching: false, refetch: () => {} };

  const activeQuery = debouncedQ && searchQuery.data?.items ? searchQuery : listQuery;
  const isTruncated = Boolean(debouncedQ && searchQuery.data?.truncated);

  useEffect(() => { setPage(1); }, [debouncedQ, stages.join(",")]);

  const queryToFilter = (debouncedQ || trimmedQ).toLowerCase();

  const filtered = useMemo(() => {
    let baseList = listQuery.data ?? [];
    if (queryToFilter) {
      if (searchQuery.data?.items) {
        baseList = searchQuery.data.items;
      } else {
        const qClean = queryToFilter.replace(/-/g, "");
        baseList = baseList.filter((item: any) => {
          const nameMatch = Boolean(displayName(item).toLowerCase().includes(queryToFilter));
          const phoneMatch = Boolean(displayPhone(item).replace(/-/g, "").includes(qClean));
          return nameMatch || phoneMatch;
        });
      }
    }
    return baseList.filter((item: any) => {
      const currentStage = item.leadStage || item.status;
      return stages.length === 0 || stages.includes(currentStage);
    });
  }, [listQuery.data, searchQuery.data?.items, queryToFilter, stages]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const isAllSelected = paginated.length > 0 && paginated.every((item: any) => selectedIds.includes(item.id));

  const handleToggleAll = (checked: boolean) => {
    if (!onToggleSelect) return;
    paginated.forEach((item: any) => { if (item.id) onToggleSelect(item.id, checked); });
  };

  const maskPhone = (p?: string) => (!p ? "-" : p.includes("-****-") ? p : p.replace(/(\d{3})\d{4}(\d{4})/, "$1-****-$2"));
  const formatDate = (d: any) => {
    if (!d) return "-";
    try { return fmtKst(d.toDate ? d.toDate() : new Date(d), { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }); } catch { return "-"; }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Button variant="outline" size="sm" onClick={() => activeQuery.refetch()} disabled={activeQuery.isFetching}>
            <RefreshCw size={13} className={activeQuery.isFetching ? "animate-spin mr-1" : "mr-1"} /> 새로고침
          </Button>
          <span style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>총 {filtered.length}건</span>
        </div>
      </div>

      {isTruncated && (
        <div style={{ background: "var(--admin-warning-soft)", border: "1px solid var(--admin-warning-border)", padding: "8px 12px", borderRadius: "6px", display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "var(--admin-warning-text)" }}>
          <AlertTriangle size={15} color="var(--admin-warning)" />
          <span>{t("admin.customers.searchTruncated") || "검색 결과가 600건을 초과하여 최근 600건 중 일부만 표시됩니다."}</span>
        </div>
      )}

      {activeQuery.isLoading ? (
        <ExperienceState kind="loading" title="상담 리드 불러오는 중" description="상담 리드 목록을 불러오고 있습니다..." />
      ) : activeQuery.isError ? (
        <ExperienceState kind="error" title={ADMIN_STATE_TEXT.loadFailTitle} description={ADMIN_STATE_TEXT.loadFailDesc} actionLabel={ADMIN_STATE_TEXT.retry} onAction={() => activeQuery.refetch()} />
      ) : filtered.length === 0 ? (
        <ExperienceState kind="empty" title="상담 리드가 없습니다" description="검색 조건과 일치하는 상담 리드가 없습니다." />
      ) : (
        <>
          <div style={{ border: "1px solid var(--admin-card-border)", borderRadius: "8px", overflowX: "auto", backgroundColor: "var(--admin-card)" }}>
            <table style={{ width: "100%", minWidth: "640px", borderCollapse: "collapse", fontSize: "13px", textAlign: "left" }}>
              <thead>
                <tr style={{ backgroundColor: "var(--admin-bg)", borderBottom: "1px solid var(--admin-card-border)", color: "var(--admin-text-muted)", fontSize: "12px" }}>
                  <th style={{ padding: "10px 14px", width: "40px" }}><input type="checkbox" aria-label="Select all" checked={isAllSelected} onChange={(e) => handleToggleAll(e.target.checked)} /></th>
                  <th style={{ padding: "10px 14px", fontWeight: 600 }}>고객명</th>
                  <th style={{ padding: "10px 14px", fontWeight: 600 }}>연락처 (PIPA)</th>
                  <th style={{ padding: "10px 14px", fontWeight: 600 }}>진행 단계</th>
                  <th style={{ padding: "10px 14px", fontWeight: 600 }}>담당 상담원</th>
                  <th style={{ padding: "10px 14px", fontWeight: 600 }}>지역/희망시간</th>
                  <th style={{ padding: "10px 14px", fontWeight: 600 }}>접수일시</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((lead: any) => {
                  const stage = STAGE_LABELS[lead.leadStage || lead.status] || { label: lead.status || "접수", color: "var(--admin-text-muted)" };
                  return (
                    <tr key={lead.id} onClick={() => setSelectedLead(lead)} style={{ borderBottom: "1px solid var(--admin-bg)", cursor: "pointer", transition: "background-color 0.15s" }} onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--admin-bg)")} onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}>
                      <td style={{ padding: "10px 14px", width: "40px" }} onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" checked={selectedIds.includes(lead.id)} onChange={(e) => onToggleSelect?.(lead.id, e.target.checked)} aria-label={displayName(lead) || "select lead"} />
                      </td>
                      <td style={{ padding: "10px 14px", fontWeight: 600, color: "var(--admin-text-main)" }}>{displayName(lead)}{lead.intakeIntent && LEAD_INTAKE_TEXTS.intentLabels[lead.intakeIntent as keyof typeof LEAD_INTAKE_TEXTS.intentLabels] && <span style={{ marginLeft: "6px", display: "inline-block", padding: "1px 6px", borderRadius: "10px", fontSize: "11px", fontWeight: 600, color: "var(--admin-accent-text)", backgroundColor: "color-mix(in srgb, var(--admin-accent-text) 12%, var(--admin-card))", border: "1px solid color-mix(in srgb, var(--admin-accent-text) 30%, var(--admin-card))" }}>{LEAD_INTAKE_TEXTS.intentLabels[lead.intakeIntent as keyof typeof LEAD_INTAKE_TEXTS.intentLabels]}</span>}</td>
                      <td style={{ padding: "10px 14px", color: "var(--admin-text-main)" }}>{maskPhone(displayPhone(lead))}</td>
                      <td style={{ padding: "10px 14px" }}><span style={{ display: "inline-block", padding: "2px 8px", borderRadius: "12px", fontSize: "11px", fontWeight: 700, color: stage.color, backgroundColor: `color-mix(in srgb, ${stage.color} 14%, var(--admin-card))`, border: `1px solid color-mix(in srgb, ${stage.color} 35%, var(--admin-card))` }}>{stage.label}</span></td>
                      <td style={{ padding: "10px 14px", color: "var(--admin-text-main)" }}><span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}><UserCheck size={12} style={{ color: lead.assigneeName ? "var(--admin-accent-text)" : "var(--admin-text-muted)" }} />{lead.assigneeName || "미배정"}</span></td>
                      <td style={{ padding: "10px 14px", color: "var(--admin-text-muted)", fontSize: "12px" }}>{lead.region || "전국"} · {lead.preferredTime || "상시"}</td>
                      <td style={{ padding: "10px 14px", color: "var(--admin-text-muted)", fontSize: "12px" }}><span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}><Calendar size={12} /> {formatDate(lead.createdAt)}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>{currentPage} / {totalPages} 페이지</span>
            <div style={{ display: "flex", gap: "6px" }}>
              <Button variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}><ChevronLeft size={14} /> 이전</Button>
              <Button variant="outline" size="sm" disabled={currentPage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>다음 <ChevronRight size={14} /></Button>
            </div>
          </div>
        </>
      )}

      {selectedLead && (
        <AdminLeadDetailDrawer consultation={selectedLead} onClose={() => { setSelectedLead(null); activeQuery.refetch(); }} />
      )}
    </div>
  );
}
