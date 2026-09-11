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
import { ShieldCheck, FileText, CheckCircle2, AlertCircle } from "lucide-react";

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
        className="max-w-xl p-6 bg-slate-900 border border-slate-700 text-white rounded-2xl shadow-2xl overflow-hidden"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader className="space-y-2">
          <div className="flex items-center gap-2 text-cyan-400 font-semibold text-sm">
            <FileText className="w-4 h-4" />
            <span>공식대리점 공식 규정 준수</span>
          </div>
          <DialogTitle className="text-xl font-bold text-slate-100 flex items-center gap-2">
            {contract.title}
          </DialogTitle>
          <DialogDescription className="text-sm text-slate-400">
            공식대리점 활동 및 투명한 정산 관리를 위해 아래 계약 규정을 확인 후 서명해 주세요.
          </DialogDescription>
        </DialogHeader>

        {/* 계약 조항 스크롤 영역 */}
        <div className="my-4 max-h-60 overflow-y-auto space-y-3 bg-slate-950/80 p-4 rounded-xl border border-slate-800 text-xs text-slate-300 leading-relaxed">
          <div className="border-b border-slate-800 pb-2">
            <h4 className="font-bold text-slate-200 mb-1">제1조 (수수료 및 정산 기준)</h4>
            <p>1. 추천 고객의 렌탈 체결 건당 기본 수수료는 <b>{contract.commissionRate.toLocaleString()}원</b>으로 산정됩니다.</p>
            <p>2. 정산 지급일은 <b>{contract.paymentDay}</b>입니다.</p>
            <p>3. 사업소득세 원천징수 세율은 <b>{contract.taxRate}</b>을 적용합니다.</p>
          </div>

          <div className="border-b border-slate-800 pb-2">
            <h4 className="font-bold text-slate-200 mb-1">제2조 (공식대리점 준수 사항)</h4>
            <ul className="list-disc pl-4 space-y-1">
              {contract.prohibitions.map((rule, idx) => (
                <li key={idx}>{rule}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-slate-200 mb-1">제3조 (효력 발생)</h4>
            <p>본 전자 서명 완료 즉시 계약의 효력이 발생하며, 대시보드 및 고유 추천인 코드가 활성화됩니다.</p>
          </div>
        </div>

        {/* 동의 폼 */}
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <label className="flex items-start gap-3 cursor-pointer p-3 bg-slate-800/60 rounded-lg border border-slate-700/50 hover:bg-slate-800">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 w-4 h-4 text-cyan-500 rounded border-slate-600 focus:ring-cyan-500"
            />
            <span className="text-xs text-slate-200">
              [필수] 위 계약 규정, 3.3% 원천징수 및 공정위 경제적 이해관계 고지 준수사항을 모두 확인하였으며 이에 동의합니다.
            </span>
          </label>

          <div className="flex items-center gap-3">
            <label className="text-xs text-slate-400 whitespace-nowrap">서명자 성명:</label>
            <input
              type="text"
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
              placeholder="홍길동"
              className="flex-1 px-3 py-2 text-sm bg-slate-950 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-500"
            />
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 text-rose-400 text-xs">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || !agreed || !signerName.trim()}
            className="w-full py-3 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-semibold rounded-xl transition flex items-center justify-center gap-2 shadow-lg shadow-cyan-950/50"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>계약 체결 및 동의 완료</span>
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default PartnerContractModal;
