import { PARTNER_LEADS_TEXT } from "@/lib/partnerLeadsText";
import React, { useState } from "react";
import { ShieldCheck, FileCheck, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { PartnerOnboardingQuestWidget } from "./PartnerOnboardingQuestWidget";

export interface PartnerReviewPanelProps {
  partnerId: string;
  partnerName?: string;
  onReviewed?: () => void;
  className?: string;
}

export const PartnerReviewPanel: React.FC<PartnerReviewPanelProps> = ({
  partnerId,
  partnerName = "파트너",
  onReviewed,
  className = "",
}) => {
  const { t } = useI18n();
  const [idVerified, setIdVerified] = useState(true);
  const [bankAccountVerified, setBankAccountVerified] = useState(true);
  const [trainingCompleted, setTrainingCompleted] = useState(false);
  const [reviewNotes, setReviewNotes] = useState("");

  const submitMutation = trpc.partnerReview.submitReview.useMutation({
    onSuccess: (_, vars) => {
      const statusText = vars.reviewStatus === "approved" ? "승인" : "보류/거절";
      toast.success(`${partnerName} 님의 파트너 심사가 [${statusText}] 처리되었습니다.`);
      setReviewNotes("");
      onReviewed?.();
    },
    onError: (err) => toast.error(err.message || "심사 처리에 실패했습니다."),
  });

  const handleSubmit = (reviewStatus: "approved" | "rejected") => {
    if (!reviewNotes.trim()) {
      toast.error(t("partnerReview.notesRequired"));
      return;
    }
    submitMutation.mutate({
      partnerId,
      idVerified,
      bankAccountVerified,
      trainingCompleted,
      reviewStatus,
      reviewNotes,
    });
  };

  return (
    <div className={`rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 text-xs text-[var(--admin-text-main)] space-y-4 ${className}`}>
      {/* 퀘스트 위젯 배선 */}
      <PartnerOnboardingQuestWidget />

      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[var(--admin-accent-text)]" />
          <div>
            <h4 className="text-sm font-bold text-[var(--admin-text-main)]">{t("partnerReview.panelTitle")}</h4>
            <p className="text-[11px] text-[var(--admin-text-muted)]">{t("partnerReview.panelSubtitle")}</p>
          </div>
        </div>
        <span className="rounded-full bg-[var(--admin-card)] border border-[var(--admin-card-border)] px-2.5 py-0.5 text-[10px] text-[var(--admin-text-muted)] font-mono">
          ID: {partnerId}
        </span>
      </div>

      {/* 심사 체크리스트 */}
      <div className="space-y-2 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-3.5">
        <span className="font-semibold text-[var(--admin-text-main)] block mb-1">필수 심사 체크리스트</span>
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={idVerified}
            onChange={(e) => setIdVerified(e.target.checked)}
            className="rounded border-[var(--admin-card-border)] bg-[var(--admin-card)] text-[var(--admin-accent-text)] focus:ring-0"
          />
          <span>신분증 사본 일치 확인 (실명 및 주민번호 앞자리 대조)</span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={bankAccountVerified}
            onChange={(e) => setBankAccountVerified(e.target.checked)}
            className="rounded border-[var(--admin-card-border)] bg-[var(--admin-card)] text-[var(--admin-accent-text)] focus:ring-0"
          />
          <span>정산용 본인 명의 계좌 사본 확인 (수수료 입금 계좌)</span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={trainingCompleted}
            onChange={(e) => setTrainingCompleted(e.target.checked)}
            className="rounded border-[var(--admin-card-border)] bg-[var(--admin-card)] text-[var(--admin-accent-text)] focus:ring-0"
          />
          <span>코웨이 세컨드잡 온라인 윤리 및 영업 가이드 교육 이수</span>
        </label>
      </div>

      {/* 심사 사유 입력 */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-semibold text-[var(--admin-text-muted)]">
          심사 사유 및 전달 메모 <strong className="text-[var(--admin-danger-text)]">*필수</strong>
        </label>
        <textarea
          rows={3}
          value={reviewNotes}
          onChange={(e) => setReviewNotes(e.target.value)}
          placeholder="승인 또는 거절/보류 시 파트너 메시지함으로 전달될 사유를 입력하세요."
          className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2.5 text-xs text-[var(--admin-text-main)] placeholder-[var(--admin-text-muted)] focus:outline-none focus:border-[var(--admin-accent)]"
        />
      </div>

      {/* 승인 / 거절 액션 */}
      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={() => handleSubmit("rejected")}
          disabled={submitMutation.isPending}
          className="flex items-center gap-1.5 rounded-xl border border-[var(--admin-danger-border)] bg-[var(--admin-danger-soft)] px-3 py-2 text-[var(--admin-danger-text)] hover:opacity-90 font-semibold"
        >
          <XCircle className="h-4 w-4" />
          <span>{PARTNER_LEADS_TEXT.reviewHold}</span>
        </button>
        <button
          type="button"
          onClick={() => handleSubmit("approved")}
          disabled={submitMutation.isPending || !idVerified || !bankAccountVerified}
          className="flex items-center gap-1.5 rounded-xl bg-[var(--admin-accent)] px-4 py-2 font-bold text-[var(--admin-on-accent)] hover:opacity-90 disabled:opacity-50"
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>{PARTNER_LEADS_TEXT.reviewApprove}</span>
        </button>
      </div>
    </div>
  );
};
export default PartnerReviewPanel;
