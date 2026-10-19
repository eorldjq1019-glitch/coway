import React, { useState, useEffect } from "react";
import { Check, CheckCircle2, Clock, Copy, MessageSquarePlus, PhoneCall, UserRoundCheck, X, XCircle, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { ExperienceState } from "@/components/ExperienceState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { priorities, getStatusLabel } from "./leadFilterUtils";
import { MaskingReasonModal } from "./MaskingReasonModal";
import { resolveStaffSelectValue } from "./staffSelect";
import { trpc } from "@/lib/trpc";
import { PARTNER_LEADS_TEXT } from "@/lib/partnerLeadsText";
import { getRoleLabel } from "@shared/roleLabels";
import { PartnerLeadHistory } from "./PartnerLeadHistory";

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

type StaffItem = { id: string; name: string; email?: string | null; role: string; openId?: string };

type PartnerLeadDetailPanelProps = {
  selectedId: string | null; detailData?: DetailData | null; isLoading: boolean; isError: boolean;
  onRefetch: () => void; staffList?: StaffItem[]; staffError?: boolean; note: string;
  setNote: (note: string) => void; onAddNote: () => void; isAddingNote: boolean;
  onUpdateLead: (params: { id: string; assignedToUserId?: string | null; priority?: keyof typeof priorities; resultType?: "상담 예정" | "관심 있음" | "보류" | "관심 없음" | "전환 완료" | null; }) => void;
  onApprovePartner: (id: string) => void; isApproving: boolean;
  onRejectPartner: (id: string) => void; isRejecting: boolean;
  onCreateSurvey: (id: string) => void; isCreatingSurvey: boolean;
  isManagerOrAbove?: boolean;
};

export const PartnerLeadDetailPanel: React.FC<PartnerLeadDetailPanelProps> = (props) => {
  const { selectedId, detailData, isLoading, isError, onRefetch, staffList = [], note, setNote, onAddNote, isAddingNote, onUpdateLead, onApprovePartner, isApproving, onRejectPartner, isRejecting, onCreateSurvey, isCreatingSurvey, isManagerOrAbove = false } = props;

  const [unmaskedPhone, setUnmaskedPhone] = useState<string | null>(null);
  const [isUnmasked, setIsUnmasked] = useState(false);
  const [isMaskingModalOpen, setIsMaskingModalOpen] = useState(false);

  useEffect(() => {
    setIsUnmasked(false);
    setUnmaskedPhone(null);
  }, [selectedId]);

  const unmaskMut = trpc.adminOps.unmaskConsultationPhone.useMutation({
    onSuccess: (data: any) => {
      if (data?.phone) setUnmaskedPhone(data.phone);
      setIsUnmasked(true);
    },
    onError: (err) => {
      toast.error(err.message || "연락처 마스킹 해제에 실패했습니다.");
    },
  });

  if (!selectedId) return <div className="partner-detail-empty"><ExperienceState kind="empty" title="지원자를 선택하세요" description="목록에서 지원자를 클릭하면 상세 상담 내역과 파트너 승인을 진행할 수 있습니다." /></div>;
  if (isLoading) return <div className="partner-detail-loading"><LoadingSkeleton lines={4} /></div>;
  if (isError || !detailData) return <div className="partner-detail-error"><ExperienceState kind="error" title="정보를 불러오지 못했습니다" description="네트워크 또는 서버 상태를 확인 후 다시 시도해 주세요." actionLabel="다시 시도" onAction={onRefetch} /></div>;

  const { lead, notes, events } = detailData;

  const displayedPhone = isUnmasked && unmaskedPhone ? unmaskedPhone : lead.phone;

  return (
    <aside className="partner-lead-detail-panel">
      <header className="detail-header">
        <div>
          <h2>{lead.name}</h2>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
            <p className="phone-line" style={{ margin: 0 }}><PhoneCall size={14} /> {displayedPhone}</p>
            <button
              type="button"
              onClick={() => {
                if (isUnmasked) {
                  setIsUnmasked(false);
                } else {
                  setIsMaskingModalOpen(true);
                }
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "3px",
                fontSize: "10px",
                padding: "2px 6px",
                borderRadius: "4px",
                border: "1px solid #d1d5db",
                background: "var(--admin-bg)",
                cursor: "pointer",
              }}
            >
              {isUnmasked ? <EyeOff size={11} /> : <Eye size={11} />}
              {isUnmasked ? "마스킹" : "마스킹 해제 (사유입력)"}
            </button>
          </div>
        </div>
        <div className="status-badge-wrap">
          <span className={`status-badge status-${lead.status}`}>{getStatusLabel(lead.status)}</span>
        </div>
      </header>

      {/* PIPA 마스킹 해제 사유 선택 모달 */}
      <MaskingReasonModal
        open={isMaskingModalOpen}
        onOpenChange={setIsMaskingModalOpen}
        customerName={lead.name}
        onConfirm={(reason) => {
          unmaskMut.mutate({ consultationId: selectedId, reason });
        }}
      />

      {/* 파트너스 승인 섹션 */}
      <section className="partner-approval-box">
        <h3><UserRoundCheck size={16} /> 파트너스 활동 승인</h3>
        {lead.partnerApprovalStatus === "approved" ? (
          <div className="approval-status approved"><CheckCircle2 size={16} color="var(--admin-success)" /><span>승인 완료 (추천인 코드: <strong>{lead.issuedReferralCode || "발급됨"}</strong>)</span></div>
        ) : lead.partnerApprovalStatus === "rejected" ? (
          <div className="approval-status rejected"><XCircle size={16} color="var(--admin-danger)" /><span>가입 거절됨</span></div>
        ) : isManagerOrAbove ? (
          <div className="approval-actions">
            <button type="button" className="btn-approve" onClick={() => onApprovePartner(selectedId)} disabled={isApproving}><Check size={14} /> 정식 파트너 승인</button>
            <button type="button" className="btn-reject" onClick={() => onRejectPartner(selectedId)} disabled={isRejecting}><X size={14} /> 거절</button>
          </div>
        ) : null}
      </section>

      {/* 상담원 및 우선순위 드롭다운 */}
      <div className="detail-form-grid">
        <label>담당 상담원
          <select value={resolveStaffSelectValue(lead.assignedToUserId, staffList)} onChange={(e) => onUpdateLead({ id: selectedId, assignedToUserId: e.target.value || null })}>
            <option value="">미배정</option>
            {staffList.map((s) => (<option key={s.id} value={s.openId ?? s.id}>{`${s.name} (${getRoleLabel(s.role)})`}</option>))}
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
        <button
          type="button"
          disabled={!lead.issuedReferralCode}
          onClick={() => {
            const shareUrl = `${window.location.origin}/m/${encodeURIComponent(lead.issuedReferralCode ?? "")}`;
            const fullText = `${shareUrl}\n[공정위 지침 준수: 본 추천 링크를 통해 렌탈 계약 체결 시 작성자에게 소정의 수수료가 지급될 수 있습니다]`;
            navigator.clipboard.writeText(fullText);
            toast.success("공정위 고지 문구가 자동 결합된 추천 링크가 복사되었습니다.");
          }}
        >
          <Copy size={14} /> 공정위 안심 추천링크 복사
        </button>
        {!lead.issuedReferralCode && isManagerOrAbove && <span>{PARTNER_LEADS_TEXT.noCode}</span>}
      </div>

      {/* 내부 메모 */}
      <section className="lead-note-box">
        <h3><MessageSquarePlus size={15} /> 내부 메모</h3>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="상담 내용과 다음 조치를 기록하세요." maxLength={4000} rows={3} />
        <button type="button" disabled={!note.trim() || isAddingNote} onClick={onAddNote}>메모 저장</button>
      </section>

      {/* 상담 및 변경 이력 */}
      <PartnerLeadHistory notes={notes} events={events} />
    </aside>
  );
};
