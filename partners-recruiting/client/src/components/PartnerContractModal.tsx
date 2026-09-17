import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "./ui/dialog";
import {
  getContractDetails,
  saveContractAcceptance,
  type PartnerContractAgreement,
} from "../lib/partnerContract";

interface PartnerContractModalProps {
  open: boolean;
  partnerId: string;
  partnerName?: string;
  onAccepted: (agreement: PartnerContractAgreement) => void;
}

export function PartnerContractModal({
  open,
  partnerId,
  partnerName = "",
  onAccepted,
}: PartnerContractModalProps) {
  const contract = getContractDetails();
  const [agreed, setAgreed] = useState(false);
  const [signerName, setSignerName] = useState(partnerName);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreed) {
      setErrorMsg("약관 및 수수료 지급 규정에 동의해 주세요.");
      return;
    }
    if (!signerName.trim()) {
      setErrorMsg("전자 서명을 위한 성명을 입력해 주세요.");
      return;
    }

    try {
      setIsSubmitting(true);
      const agreement = saveContractAcceptance(partnerId, signerName.trim());
      setErrorMsg(null);
      onAccepted(agreement);
    } catch (err: any) {
      setErrorMsg(err.message || "계약 체결 중 오류가 발생했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open}>
      <DialogContent
        className="max-w-xl p-6 bg-background border border-border text-foreground rounded-xl shadow-sm overflow-hidden"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader className="space-y-2">
          <div className="text-muted-foreground font-semibold text-sm">
            공식대리점 공식 규정 준수
          </div>
          <DialogTitle className="text-xl font-bold text-foreground">
            {contract.title}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            공식대리점 활동 및 투명한 정산 관리를 위해 아래 계약 규정을 확인 후 서명해 주세요.
          </DialogDescription>
        </DialogHeader>

        {/* 계약 조항 스크롤 영역 */}
        <div className="my-4 max-h-60 overflow-y-auto space-y-3 bg-muted p-4 rounded-xl border border-border text-xs text-muted-foreground leading-relaxed">
          <div className="border-b border-border pb-2">
            <h4 className="font-bold text-foreground mb-1">제1조 (수수료 및 정산 기준)</h4>
            <p>1. 추천 고객의 렌탈 체결 건당 수수료는 운영 기준에 따른 <b>평균</b> 금액이며, 약정 기간과 방문관리·셀프관리 여부에 따라 달라집니다.</p>
            <p>2. 정산 지급일은 <b>{contract.paymentDay}</b>입니다.</p>
            <p>3. 사업소득세 원천징수 세율은 <b>{contract.taxRate}</b>을 적용합니다.</p>
          </div>

          <div className="border-b border-border pb-2">
            <h4 className="font-bold text-foreground mb-1">제2조 (공식대리점 준수 사항)</h4>
            <ul className="list-disc pl-4 space-y-1">
              {contract.prohibitions.map((rule, idx) => (
                <li key={idx}>{rule}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-foreground mb-1">제3조 (효력 발생)</h4>
            <p>본 전자 서명 완료 즉시 계약의 효력이 발생하며, 대시보드 및 고유 추천인 코드가 활성화됩니다.</p>
          </div>
        </div>

        {/* 동의 폼 */}
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <label className="flex items-start gap-3 cursor-pointer p-3 bg-muted rounded-xl border border-border hover:bg-muted/80">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 w-4 h-4 text-primary rounded border-border focus:ring-primary"
            />
            <span className="text-xs text-foreground">
              [필수] 위 계약 규정, 3.3% 원천징수 및 공정위 경제적 이해관계 고지 준수사항을 모두 확인하였으며 이에 동의합니다.
            </span>
          </label>

          <div className="flex items-center gap-3">
            <label className="text-xs text-muted-foreground whitespace-nowrap">서명자 성명:</label>
            <input
              type="text"
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
              placeholder="홍길동"
              className="flex-1 px-3 py-2 text-sm bg-background border border-border rounded-xl text-foreground focus:outline-none focus:border-foreground"
            />
          </div>

          {errorMsg && (
            <div className="text-red-500 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || !agreed || !signerName.trim()}
            className="w-full py-3 bg-primary hover:opacity-90 disabled:opacity-50 text-primary-foreground text-sm font-semibold rounded-xl transition flex items-center justify-center shadow-sm cursor-pointer"
          >
            계약 체결 및 동의 완료
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default PartnerContractModal;
