import { useMemo, useState } from "react";
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageSquarePlus,
  PhoneCall,
  RefreshCw,
  Search,
  Send,
  SlidersHorizontal,
  UserRoundCheck,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { filterLeads } from "@/lib/leadFilters";
import { ExperienceState } from "@/components/ExperienceState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import AdminShell from "./AdminShell";

const statuses = { new: "신규", contacted: "연락 완료", qualified: "상담 진행", closed: "완료", archived: "보관" } as const;
const priorities = { low: "낮음", normal: "보통", high: "높음", urgent: "긴급" } as const;

function LeadsContent() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");

  const leads = trpc.staff.leads.useQuery();
  const staff = trpc.staff.users.useQuery();
  const utils = trpc.useUtils();
  const detail = trpc.staff.lead.useQuery({ id: selectedId ?? "" }, { enabled: Boolean(selectedId) });

  const refresh = () =>
    Promise.all([
      utils.staff.leads.invalidate(),
      selectedId ? utils.staff.lead.invalidate({ id: selectedId }) : Promise.resolve(),
    ]);

  const update = trpc.staff.updateLead.useMutation({ onSuccess: refresh, onError: (e) => toast.error(e.message) });
  const addNote = trpc.staff.addNote.useMutation({
    onSuccess: () => { setNote(""); refresh(); },
    onError: (e) => toast.error(e.message),
  });
  const queue = trpc.staff.queueLeadAutomations.useMutation({
    onSuccess: () => { refresh(); toast.success("자동 발송 준비가 생성되었습니다."); },
    onError: (e) => toast.error(e.message),
  });
  const survey = trpc.staff.createSurvey.useMutation({
    onSuccess: (token) => {
      navigator.clipboard?.writeText(`${window.location.origin}/survey?token=${token}`);
      toast.success("만족도 설문 링크를 복사했습니다.");
    },
    onError: (e) => toast.error(e.message),
  });
  const approvePartner = trpc.admin.approvePartner.useMutation({
    onSuccess: (data) => {
      refresh();
      toast.success(`파트너스 허가 완료! 발급 코드: ${data.code}`);
    },
    onError: (e) => toast.error(e.message),
  });
  const rejectPartner = trpc.admin.rejectPartner.useMutation({
    onSuccess: () => {
      refresh();
      toast.info("파트너스 신청을 거절했습니다.");
    },
    onError: (e) => toast.error(e.message),
  });

  const visibleLeads = useMemo(
    () => filterLeads(leads.data ?? [], query, statusFilter, priorityFilter),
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

  const renderRow = (lead: NonNullable<typeof leads.data>[number]) => (
    <article
      className={`lead-row lead-row-advanced ${selectedId === lead.id ? "selected" : ""}`}
      key={lead.id}
      onClick={() => setSelectedId(lead.id)}
    >
      <div>
        <strong>{lead.name}</strong>
        <a href={`tel:${lead.phone.replace(/[^0-9+]/g, "")}`} onClick={(e) => e.stopPropagation()}>
          <PhoneCall size={13} /> {lead.phone}
        </a>
        {lead.partnerApprovalStatus === "approved" ? (
          <small className="partner-tag approved">파트너 승인</small>
        ) : lead.partnerApprovalStatus === "rejected" ? (
          <small className="partner-tag rejected">파트너 거절</small>
        ) : null}
        {lead.duplicateCount > 1 ? <small className="duplicate-lead">중복 {lead.duplicateCount}건</small> : null}
      </div>
      <div className="lead-preferred-time">
        <CalendarClock size={14} />
        <span>{lead.preferredTime}<small>{lead.preferredTimeSlot || "세부 시간 미지정"}</small></span>
      </div>
      <div className="lead-contact-method">{lead.preferredContactMethod}</div>
      <div>
        <span className={`priority-pill ${lead.priority}`}>{priorities[lead.priority]}</span>
        <small>{lead.assigneeName || "미배정"}</small>
      </div>
      <div>
        <span className="code-pill">{lead.referralCode || "직접 유입"}</span>
        <small>{[lead.utmSource, lead.utmMedium, lead.utmCampaign].filter(Boolean).join(" / ") || "UTM 없음"}</small>
      </div>
      <select
        value={lead.status}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => update.mutate({ id: lead.id, status: e.target.value as keyof typeof statuses })}
        disabled={update.isPending}
        aria-label={`${lead.name} 신청 상태`}
      >
        {Object.entries(statuses).map(([v, label]) => (
          <option key={v} value={v}>{label}</option>
        ))}
      </select>
    </article>
  );

  const listContent = leads.isLoading ? (
    <div className="lead-skeleton"><LoadingSkeleton lines={6} /></div>
  ) : leads.isError ? (
    <ExperienceState kind="error" title="상담 신청 목록을 불러오지 못했어요." description="네트워크 상태를 확인한 뒤 다시 시도해 주세요." actionLabel="다시 시도" onAction={() => leads.refetch()} className="admin-state-inline" />
  ) : visibleLeads.length ? (
    <div className="lead-table">
      <div className="lead-table-head lead-table-head-advanced">
        <span>신청자</span><span>희망 시간</span><span>연락 방법</span><span>우선순위·담당</span><span>유입 정보</span><span>상태</span>
      </div>
      {grouped.urgent.map(renderRow)}
      {grouped.rest.map(renderRow)}
    </div>
  ) : (
    <div className="admin-empty lead-empty-state">
      <UserRoundCheck size={28} />
      <strong>{hasFilters ? "조건에 맞는 상담 신청이 없습니다." : "아직 접수된 상담 신청이 없습니다."}</strong>
      <p>{hasFilters ? "필터를 초기화하거나 다른 검색어를 입력해 보세요." : "새 신청이 접수되면 이곳에서 배정·메모·후속 안내를 관리할 수 있습니다."}</p>
      {hasFilters ? <button type="button" onClick={resetFilters}>필터 초기화</button> : <a href="/apply" target="_blank" rel="noreferrer">상담 신청 화면 열기</a>}
    </div>
  );

  const activeLeadId = selectedId ?? "";
  const partnerStatus = detail.data?.lead.partnerApprovalStatus ?? "pending";
  const issuedCode = detail.data?.lead.issuedReferralCode;

  const detailContent = !selectedId ? (
    <div className="lead-detail-empty">
      <UserRoundCheck size={28} />
      <p>리드를 선택하면 배정, 메모, 파트너스 승인 및 설문 링크를 관리할 수 있습니다.</p>
    </div>
  ) : detail.isLoading ? (
    <div className="lead-skeleton"><LoadingSkeleton lines={5} /></div>
  ) : detail.isError ? (
    <ExperienceState kind="error" title="상담 상세 정보를 불러오지 못했어요." description="잠시 후 다시 시도해 주세요." actionLabel="다시 시도" onAction={() => detail.refetch()} className="admin-state-inline" />
  ) : detail.data ? (
    <>
      <div className="lead-detail-top">
        <p>LEAD DETAIL</p>
        <h2>{detail.data.lead.name}</h2>
        <a href={`tel:${detail.data.lead.phone}`}><PhoneCall size={13} /> {detail.data.lead.phone}</a>
      </div>

      <section className="lead-partner-box">
        <div className="lead-partner-head">
          <div><p>PARTNER REVIEW</p><h3>파트너스 자격</h3></div>
          {partnerStatus === "approved" ? (
            <span className="partner-badge approved"><CheckCircle2 size={13} /> 승인 완료</span>
          ) : partnerStatus === "rejected" ? (
            <span className="partner-badge rejected"><XCircle size={13} /> 거절됨</span>
          ) : (
            <span className="partner-badge pending"><Clock size={13} /> 심사 대기</span>
          )}
        </div>
        {partnerStatus === "pending" ? (
          <div className="lead-partner-actions">
            <button type="button" className="btn-partner-approve" disabled={approvePartner.isPending || rejectPartner.isPending} onClick={() => approvePartner.mutate({ consultationId: activeLeadId })}>
              <Check size={14} /> 파트너스 허가 (코드 자동발급)
            </button>
            <button type="button" className="btn-partner-reject" disabled={approvePartner.isPending || rejectPartner.isPending} onClick={() => rejectPartner.mutate({ consultationId: activeLeadId })}>
              <X size={14} /> 거절
            </button>
          </div>
        ) : partnerStatus === "approved" && issuedCode ? (
          <div className="lead-partner-code-card">
            <div><small>발급된 추천인 코드</small><strong>{issuedCode}</strong></div>
            <button type="button" onClick={async () => { await navigator.clipboard.writeText(issuedCode); toast.success("추천인 코드를 복사했습니다."); }}>
              <Copy size={13} /> 복사
            </button>
          </div>
        ) : null}
      </section>

      <div className="lead-detail-controls">
        <label>담당자
          <select value={detail.data.lead.assignedToUserId ?? ""} onChange={(e) => update.mutate({ id: activeLeadId, assignedToUserId: e.target.value || null })}>
            <option value="">미배정</option>
            {staff.data?.map((u) => <option key={u.id} value={u.id}>{u.name || u.email || `운영자 ${u.id}`} · {u.role}</option>)}
          </select>
          {staff.isError ? <small className="field-error">담당자 목록을 불러오지 못했습니다.</small> : null}
        </label>
        <label>우선순위
          <select value={detail.data.lead.priority} onChange={(e) => update.mutate({ id: activeLeadId, priority: e.target.value as keyof typeof priorities })}>
            {Object.entries(priorities).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
        <label>상담 결과
          <select value={detail.data.lead.resultType ?? ""} onChange={(e) => update.mutate({ id: activeLeadId, resultType: (e.target.value || null) as "상담 예정" | "관심 있음" | "보류" | "관심 없음" | "전환 완료" | null })}>
            <option value="">미정</option>
            {["상담 예정", "관심 있음", "보류", "관심 없음", "전환 완료"].map((v) => <option key={v}>{v}</option>)}
          </select>
        </label>
      </div>

      <div className="lead-action-buttons">
        <button type="button" onClick={() => queue.mutate({ consultationId: activeLeadId })} disabled={queue.isPending}><Send size={14} /> 자동 안내 준비</button>
        <button type="button" onClick={() => survey.mutate({ consultationId: activeLeadId })} disabled={survey.isPending}><Copy size={14} /> 만족도 링크 복사</button>
      </div>

      <section className="lead-note-box">
        <h3><MessageSquarePlus size={15} /> 내부 메모</h3>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="상담 내용과 다음 조치를 기록하세요." maxLength={4000} />
        <button type="button" disabled={!note.trim() || addNote.isPending} onClick={() => addNote.mutate({ consultationId: activeLeadId, body: note })}>메모 저장</button>
      </section>

      <section className="lead-timeline">
        <h3>상담 이력</h3>
        {detail.data.events.length ? detail.data.events.map((ev) => (
          <article key={ev.id}>
            <strong>{ev.eventType.replaceAll("_", " ")}</strong>
            <p>{ev.detail || "상태가 변경되었습니다."}</p>
            <time>{new Date(ev.createdAt).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" })}</time>
          </article>
        )) : <p>아직 기록이 없습니다.</p>}
      </section>
    </>
  ) : null;

  return (
    <div className="admin-screen">
      <div className="admin-heading">
        <div>
          <p>LEAD OPERATIONS</p>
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
        <aside className="lead-detail-panel">{detailContent}</aside>
      </section>
    </div>
  );
}

export default function AdminLeads() {
  return <AdminShell><LeadsContent /></AdminShell>;
}
