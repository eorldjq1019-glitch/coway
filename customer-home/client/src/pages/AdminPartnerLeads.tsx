import { useMemo, useState } from "react";
import { RefreshCw, Search, SlidersHorizontal, UserRoundCheck, X } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import AdminShell from "./AdminShell";
import { filterLeads, statuses, priorities } from "@/components/admin/partner-leads/leadFilterUtils";
import { PartnerLeadRow, type PartnerLeadItem } from "@/components/admin/partner-leads/PartnerLeadRow";
import { PartnerLeadDetailPanel } from "@/components/admin/partner-leads/PartnerLeadDetailPanel";
import "./AdminPartnerLeads.css";

function PartnerLeadsContent() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");

  const leads = trpc.partnerAdmin.leads.useQuery();
  const staff = trpc.partnerAdmin.staffUsers.useQuery();
  const utils = trpc.useUtils();
  const detail = trpc.partnerAdmin.leadDetail.useQuery(
    { id: selectedId ?? "" },
    { enabled: Boolean(selectedId) }
  );

  const refresh = () =>
    Promise.all([
      utils.partnerAdmin.leads.invalidate(),
      selectedId ? utils.partnerAdmin.leadDetail.invalidate({ id: selectedId }) : Promise.resolve(),
    ]);

  const update = trpc.partnerAdmin.updateLead.useMutation({ onSuccess: refresh, onError: (e) => toast.error(e.message) });
  const addNote = trpc.partnerAdmin.addLeadNote.useMutation({
    onSuccess: () => { setNote(""); refresh(); },
    onError: (e) => toast.error(e.message),
  });
  const survey = trpc.partnerAdmin.createSurvey.useMutation({
    onSuccess: (token) => {
      navigator.clipboard?.writeText(`${window.location.origin}/survey?token=${token}`);
      toast.success("만족도 설문 링크를 복사했습니다.");
    },
    onError: (e) => toast.error(e.message),
  });
  const approvePartner = trpc.partnerAdmin.approvePartner.useMutation({
    onSuccess: (data) => {
      refresh();
      toast.success(`파트너스 허가 완료! 발급 코드: ${data.code}`);
    },
    onError: (e) => toast.error(e.message),
  });
  const rejectPartner = trpc.partnerAdmin.rejectPartner.useMutation({
    onSuccess: () => {
      refresh();
      toast.info("파트너스 신청을 거절했습니다.");
    },
    onError: (e) => toast.error(e.message),
  });

  const visibleLeads = useMemo(
    () => filterLeads((leads.data ?? []) as PartnerLeadItem[], query, statusFilter, priorityFilter),
    [leads.data, priorityFilter, query, statusFilter]
  );
  const grouped = useMemo(
    () => ({
      urgent: visibleLeads.filter((l) => l.priority === "urgent"),
      rest: visibleLeads.filter((l) => l.priority !== "urgent"),
    }),
    [visibleLeads]
  );
  const hasFilters = Boolean(query || statusFilter !== "all" || priorityFilter !== "all");
  const resetFilters = () => { setQuery(""); setStatusFilter("all"); setPriorityFilter("all"); };

  const listContent = leads.isLoading ? (
    <div className="lead-skeleton"><LoadingSkeleton lines={6} /></div>
  ) : leads.isError ? (
    <ExperienceState kind="error" title="상담 신청 목록을 불러오지 못했어요." description="네트워크 상태를 확인한 뒤 다시 시도해 주세요." actionLabel="다시 시도" onAction={() => leads.refetch()} className="admin-state-inline" />
  ) : visibleLeads.length ? (
    <div className="lead-table">
      <div className="lead-table-head lead-table-head-advanced">
        <span>신청자</span><span>희망 시간</span><span>연락 방법</span><span>우선순위·담당</span><span>유입 정보</span><span>상태</span>
      </div>
      {grouped.urgent.map((lead) => (
        <PartnerLeadRow
          key={lead.id}
          lead={lead}
          isSelected={selectedId === lead.id}
          onSelect={setSelectedId}
          onStatusChange={(id, st) => update.mutate({ id, status: st })}
          disabled={update.isPending}
        />
      ))}
      {grouped.rest.map((lead) => (
        <PartnerLeadRow
          key={lead.id}
          lead={lead}
          isSelected={selectedId === lead.id}
          onSelect={setSelectedId}
          onStatusChange={(id, st) => update.mutate({ id, status: st })}
          disabled={update.isPending}
        />
      ))}
    </div>
  ) : (
    <div className="lead-empty-state">
      <UserRoundCheck size={28} />
      <strong>{hasFilters ? "조건에 맞는 상담 신청이 없습니다." : "아직 접수된 상담 신청이 없습니다."}</strong>
      <p>{hasFilters ? "필터를 초기화하거나 다른 검색어를 입력해 보세요." : "새 신청이 접수되면 이곳에서 배정·메모·후속 안내를 관리할 수 있습니다."}</p>
      {hasFilters ? <button type="button" onClick={resetFilters}>필터 초기화</button> : null}
    </div>
  );

  return (
    <div className="admin-screen">
      <div className="admin-heading">
        <div>
          <p>PARTNER LEAD OPERATIONS</p>
          <h1>상담 신청 현황</h1>
          <span>리드 우선순위, 파트너스 승인, 담당자, 후속 일정과 내부 기록을 함께 관리합니다.</span>
        </div>
        <button type="button" className="admin-outline" onClick={() => leads.refetch()}><RefreshCw size={15} /> 새로고침</button>
      </div>
      <section className="lead-ops-layout">
        <div className="admin-section lead-section">
          <div className="lead-filter-bar">
            <div className="lead-search">
              <Search size={15} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="이름·연락처·담당자·추천 코드 검색" aria-label="상담 신청 검색" />
              {query ? <button type="button" onClick={() => setQuery("")} aria-label="검색어 지우기"><X size={14} /></button> : null}
            </div>
            <label>
              <SlidersHorizontal size={14} /><span className="sr-only">상태 필터</span>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">전체 상태</option>
                {Object.entries(statuses).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </label>
            <label>
              <span className="sr-only">우선순위 필터</span>
              <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
                <option value="all">전체 우선순위</option>
                {Object.entries(priorities).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </label>
            {hasFilters ? <button type="button" className="lead-filter-reset" onClick={resetFilters}>필터 초기화</button> : null}
          </div>
          <p className="lead-filter-summary" aria-live="polite">전체 {leads.data?.length ?? 0}건 중 <strong>{visibleLeads.length}건</strong>을 표시하고 있습니다.</p>
          {listContent}
        </div>
        <aside className="lead-detail-panel">
          <PartnerLeadDetailPanel
            selectedId={selectedId}
            detailData={detail.data as any}
            isLoading={detail.isLoading}
            isError={detail.isError}
            onRefetch={() => detail.refetch()}
            staffList={staff.data}
            staffError={staff.isError}
            note={note}
            setNote={setNote}
            onAddNote={() => selectedId && addNote.mutate({ consultationId: selectedId, body: note })}
            isAddingNote={addNote.isPending}
            onUpdateLead={(params) => update.mutate(params as any)}
            onApprovePartner={(id) => approvePartner.mutate({ consultationId: id })}
            isApproving={approvePartner.isPending}
            onRejectPartner={(id) => rejectPartner.mutate({ consultationId: id })}
            isRejecting={rejectPartner.isPending}
            onCreateSurvey={(id) => survey.mutate({ consultationId: id })}
            isCreatingSurvey={survey.isPending}
          />
        </aside>
      </section>
    </div>
  );
}

export default function AdminPartnerLeads() {
  return (
    <AdminShell eyebrow="PARTNERS" title="파트너스 리드 관리">
      <PartnerLeadsContent />
    </AdminShell>
  );
}
