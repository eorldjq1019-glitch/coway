import React from "react";
import { Check, CheckCircle2, Clock, Copy, MessageSquarePlus, PhoneCall, UserRoundCheck, X, XCircle } from "lucide-react";
import { toast } from "sonner";
import { ExperienceState } from "@/components/ExperienceState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { priorities } from "./leadFilterUtils";

export type DetailData = {
  lead: {
    id: string; name: string; phone: string; status: string;
    priority: keyof typeof priorities; resultType?: string | null;
    partnerApprovalStatus?: "pending" | "approved" | "rejected";
    issuedReferralCode?: string | null; assignedToUserId?: string | null;
  };
  notes: Array<{ id: string; body: string; createdAt: Date | string; authorName?: string | null }>;
  events: Array<{ id: string; eventType: string; detail?: string | null; createdAt: Date | string }>;
};

type StaffItem = { id: string; name: string; email?: string | null; role: string };

type PartnerLeadDetailPanelProps = {
  selectedId: string | null; detailData?: DetailData | null; isLoading: boolean; isError: boolean;
  onRefetch: () => void; staffList?: StaffItem[]; staffError?: boolean; note: string;
  setNote: (note: string) => void; onAddNote: () => void; isAddingNote: boolean;
  onUpdateLead: (params: { id: string; assignedToUserId?: string | null; priority?: keyof typeof priorities; resultType?: "상담 예정" | "관심 있음" | "보류" | "관심 없음" | "전환 완료" | null; }) => void;
  onApprovePartner: (id: string) => void; isApproving: boolean;
  onRejectPartner: (id: string) => void; isRejecting: boolean;
  onCreateSurvey: (id: string) => void; isCreatingSurvey: boolean;
};

export const PartnerLeadDetailPanel: React.FC<PartnerLeadDetailPanelProps> = (props) => {
  const { selectedId, detailData, isLoading, isError, onRefetch, staffList = [], note, setNote, onAddNote, isAddingNote, onUpdateLead, onApprovePartner, isApproving, onRejectPartner, isRejecting, onCreateSurvey, isCreatingSurvey } = props;

  if (!selectedId) return <div className="partner-detail-empty"><ExperienceState kind="empty" title="지원자를 선택하세요" description="목록에서 지원자를 클릭하면 상세 상담 내역과 파트너 승인을 진행할 수 있습니다." /></div>;
  if (isLoading) return <div className="partner-detail-loading"><LoadingSkeleton lines={4} /></div>;
  if (isError || !detailData) return <div className="partner-detail-error"><ExperienceState kind="error" title="정보를 불러오지 못했습니다" description="네트워크 또는 서버 상태를 확인 후 다시 시도해 주세요." actionLabel="다시 시도" onAction={onRefetch} /></div>;

  const { lead, notes, events } = detailData;

  return (
    <aside className="partner-lead-detail-panel">
      <header className="detail-header">
        <div>
          <h2>{lead.name}</h2>
          <p className="phone-line"><PhoneCall size={14} /> {lead.phone}</p>
        </div>
        <div className="status-badge-wrap">
          <span className={`status-badge status-${lead.status}`}>{lead.status}</span>
        </div>
      </header>

      {/* 파트너스 승인 섹션 */}
      <section className="partner-approval-box">
        <h3><UserRoundCheck size={16} /> 파트너스 활동 승인</h3>
        {lead.partnerApprovalStatus === "approved" ? (
          <div className="approval-status approved"><CheckCircle2 size={16} color="#059669" /><span>승인 완료 (추천인 코드: <strong>{lead.issuedReferralCode || "발급됨"}</strong>)</span></div>
        ) : lead.partnerApprovalStatus === "rejected" ? (
          <div className="approval-status rejected"><XCircle size={16} color="#dc2626" /><span>가입 거절됨</span></div>
        ) : (
          <div className="approval-actions">
            <button type="button" className="btn-approve" onClick={() => onApprovePartner(selectedId)} disabled={isApproving}><Check size={14} /> 정식 파트너 승인</button>
            <button type="button" className="btn-reject" onClick={() => onRejectPartner(selectedId)} disabled={isRejecting}><X size={14} /> 거절</button>
          </div>
        )}
      </section>

      {/* 담당자 및 우선순위 드롭다운 */}
      <div className="detail-form-grid">
        <label>담당 상담원
          <select value={lead.assignedToUserId || ""} onChange={(e) => onUpdateLead({ id: selectedId, assignedToUserId: e.target.value || null })}>
            <option value="">미배정</option>
            {staffList.map((s) => (<option key={s.id} value={s.id}>{s.name} ({s.role})</option>))}
          </select>
        </label>
        <label>우선순위
          <select value={lead.priority} onChange={(e) => onUpdateLead({ id: selectedId, priority: e.target.value as keyof typeof priorities })}>
            {Object.entries(priorities).map(([v, label]) => (<option key={v} value={v}>{label}</option>))}
          </select>
        </label>
        <label>상담 결과
          <select value={lead.resultType ?? ""} onChange={(e) => onUpdateLead({ id: selectedId, resultType: (e.target.value || null) as any })}>
            <option value="">미정</option>
            {["상담 예정", "관심 있음", "보류", "관심 없음", "전환 완료"].map((v) => (<option key={v} value={v}>{v}</option>))}
          </select>
        </label>
      </div>

      <div className="lead-action-buttons">
        <button type="button" onClick={() => onCreateSurvey(selectedId)} disabled={isCreatingSurvey}><Copy size={14} /> 만족도 링크 복사</button>
      </div>

      {/* 내부 메모 */}
      <section className="lead-note-box">
        <h3><MessageSquarePlus size={15} /> 내부 메모</h3>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="상담 내용과 다음 조치를 기록하세요." maxLength={4000} rows={3} />
        <button type="button" disabled={!note.trim() || isAddingNote} onClick={onAddNote}>메모 저장</button>
      </section>

      {/* 활동 이력 */}
      <section className="lead-timeline">
        <h3>상담 이력 ({events.length})</h3>
        {events.length ? (
          events.map((ev) => (
            <article key={ev.id} className="timeline-item">
              <strong>{ev.eventType.replaceAll("_", " ")}</strong>
              <p>{ev.detail || "상태가 변경되었습니다."}</p>
              <time>{new Date(ev.createdAt).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" })}</time>
            </article>
          ))
        ) : (<p className="timeline-empty">아직 기록이 없습니다.</p>)}
      </section>
    </aside>
  );
};
