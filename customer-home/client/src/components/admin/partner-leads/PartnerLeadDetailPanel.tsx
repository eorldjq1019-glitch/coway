import React from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageSquarePlus,
  PhoneCall,
  UserRoundCheck,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { ExperienceState } from "@/components/ExperienceState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { priorities } from "./leadFilterUtils";

export type DetailData = {
  lead: {
    id: string;
    name: string;
    phone: string;
    status: string;
    priority: keyof typeof priorities;
    resultType?: string | null;
    partnerApprovalStatus?: "pending" | "approved" | "rejected";
    issuedReferralCode?: string | null;
    assignedToUserId?: string | null;
  };
  notes: Array<{ id: string; body: string; createdAt: Date | string; authorName?: string | null }>;
  events: Array<{ id: string; eventType: string; detail?: string | null; createdAt: Date | string }>;
};

type StaffItem = { id: string; name: string; email?: string | null; role: string };

type PartnerLeadDetailPanelProps = {
  selectedId: string | null;
  detailData?: DetailData | null;
  isLoading: boolean;
  isError: boolean;
  onRefetch: () => void;
  staffList?: StaffItem[];
  staffError?: boolean;
  note: string;
  setNote: (note: string) => void;
  onAddNote: () => void;
  isAddingNote: boolean;
  onUpdateLead: (params: {
    id: string;
    assignedToUserId?: string | null;
    priority?: keyof typeof priorities;
    resultType?: "상담 예정" | "관심 있음" | "보류" | "관심 없음" | "전환 완료" | null;
  }) => void;
  onApprovePartner: (id: string) => void;
  isApproving: boolean;
  onRejectPartner: (id: string) => void;
  isRejecting: boolean;
  onCreateSurvey: (id: string) => void;
  isCreatingSurvey: boolean;
};

export const PartnerLeadDetailPanel: React.FC<PartnerLeadDetailPanelProps> = ({
  selectedId,
  detailData,
  isLoading,
  isError,
  onRefetch,
  staffList = [],
  staffError = false,
  note,
  setNote,
  onAddNote,
  isAddingNote,
  onUpdateLead,
  onApprovePartner,
  isApproving,
  onRejectPartner,
  isRejecting,
  onCreateSurvey,
  isCreatingSurvey,
}) => {
  if (!selectedId) {
    return (
      <div className="lead-detail-empty">
        <UserRoundCheck size={28} />
        <p>리드를 선택하면 배정, 메모, 파트너스 승인 및 설문 링크를 관리할 수 있습니다.</p>
      </div>
    );
  }

  if (isLoading) {
    return <div className="lead-skeleton"><LoadingSkeleton lines={5} /></div>;
  }

  if (isError || !detailData) {
    return (
      <ExperienceState
        kind="error"
        title="상담 상세 정보를 불러오지 못했어요."
        description="잠시 후 다시 시도해 주세요."
        actionLabel="다시 시도"
        onAction={onRefetch}
        className="admin-state-inline"
      />
    );
  }

  const { lead, events } = detailData;
  const partnerStatus = lead.partnerApprovalStatus ?? "pending";
  const issuedCode = lead.issuedReferralCode;

  return (
    <>
      <div className="lead-detail-top">
        <p>LEAD DETAIL</p>
        <h2>{lead.name}</h2>
        <a href={`tel:${lead.phone}`}><PhoneCall size={13} /> {lead.phone}</a>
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
            <button
              type="button"
              className="btn-partner-approve"
              disabled={isApproving || isRejecting}
              onClick={() => onApprovePartner(selectedId)}
            >
              <Check size={14} /> 파트너스 허가 (코드 자동발급)
            </button>
            <button
              type="button"
              className="btn-partner-reject"
              disabled={isApproving || isRejecting}
              onClick={() => onRejectPartner(selectedId)}
            >
              <X size={14} /> 거절
            </button>
          </div>
        ) : partnerStatus === "approved" && issuedCode ? (
          <div className="lead-partner-code-card">
            <div><small>발급된 추천인 코드</small><strong>{issuedCode}</strong></div>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(issuedCode);
                toast.success("추천인 코드를 복사했습니다.");
              }}
            >
              <Copy size={13} /> 복사
            </button>
          </div>
        ) : null}
      </section>

      <div className="lead-detail-controls">
        <label>담당자
          <select
            value={lead.assignedToUserId ?? ""}
            onChange={(e) => onUpdateLead({ id: selectedId, assignedToUserId: e.target.value || null })}
          >
            <option value="">미배정</option>
            {staffList.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name || u.email || `운영자 ${u.id}`} · {u.role}
              </option>
            ))}
          </select>
          {staffError && <small className="field-error">담당자 목록을 불러오지 못했습니다.</small>}
        </label>
        <label>우선순위
          <select
            value={lead.priority}
            onChange={(e) => onUpdateLead({ id: selectedId, priority: e.target.value as keyof typeof priorities })}
          >
            {Object.entries(priorities).map(([v, label]) => (
              <option key={v} value={v}>{label}</option>
            ))}
          </select>
        </label>
        <label>상담 결과
          <select
            value={lead.resultType ?? ""}
            onChange={(e) => onUpdateLead({
              id: selectedId,
              resultType: (e.target.value || null) as "상담 예정" | "관심 있음" | "보류" | "관심 없음" | "전환 완료" | null,
            })}
          >
            <option value="">미정</option>
            {["상담 예정", "관심 있음", "보류", "관심 없음", "전환 완료"].map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="lead-action-buttons">
        <button
          type="button"
          onClick={() => onCreateSurvey(selectedId)}
          disabled={isCreatingSurvey}
        >
          <Copy size={14} /> 만족도 링크 복사
        </button>
      </div>

      <section className="lead-note-box">
        <h3><MessageSquarePlus size={15} /> 내부 메모</h3>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="상담 내용과 다음 조치를 기록하세요."
          maxLength={4000}
        />
        <button
          type="button"
          disabled={!note.trim() || isAddingNote}
          onClick={onAddNote}
        >
          메모 저장
        </button>
      </section>

      <section className="lead-timeline">
        <h3>상담 이력</h3>
        {events.length ? (
          events.map((ev) => (
            <article key={ev.id}>
              <strong>{ev.eventType.replaceAll("_", " ")}</strong>
              <p>{ev.detail || "상태가 변경되었습니다."}</p>
              <time>
                {new Date(ev.createdAt).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" })}
              </time>
            </article>
          ))
        ) : (
          <p>아직 기록이 없습니다.</p>
        )}
      </section>
    </>
  );
};
