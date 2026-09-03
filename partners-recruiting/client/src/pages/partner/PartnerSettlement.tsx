import React, { useState } from "react";
import { useParams } from "wouter";
import { DollarSign, AlertCircle, FileText, CheckCircle2, HelpCircle } from "lucide-react";
import { toast } from "sonner";
import { PartnerLayout } from "./PartnerLayout";

export const PartnerSettlement: React.FC = () => {
  const params = useParams<{ token: string }>();
  const token = params.token || "demo-token";

  const [disputeReason, setDisputeReason] = useState("");
  const [showDisputeModal, setShowDisputeModal] = useState(false);

  const settlementInfo = {
    month: "2026년 08월 정산분",
    status: "지급완료",
    contracts: 6,
    gross: 720000,
    tax: 23760, // 3.3%
    net: 696240,
    paidDate: "2026-09-10",
  };

  const handleDisputeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeReason.trim()) {
      toast.error("이의 제기 사유를 입력해주세요.");
      return;
    }
    toast.success("정산 이의 제기가 지점 관리자에게 접수되었습니다.");
    setShowDisputeModal(false);
    setDisputeReason("");
  };

  return (
    <PartnerLayout token={token}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-emerald-400" />
              파트너 수수료 정산 내역서
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              소득세법상 사업소득 원천징수세율(3.3%)이 자동 차감된 실 입금 내역입니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowDisputeModal(true)}
            className="flex items-center gap-1 text-xs text-slate-300 hover:text-white bg-slate-900 border border-slate-700 px-3 py-1.5 rounded-xl"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>정산 이의 제기</span>
          </button>
        </div>

        {/* 정산 요약 카드 */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <span className="text-sm font-bold text-white">{settlementInfo.month}</span>
            <span className="rounded-full bg-emerald-500/20 px-3 py-0.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/30">
              {settlementInfo.status}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <span className="text-slate-400 text-xs">총 성과 수수료 ({settlementInfo.contracts}건)</span>
              <div className="text-lg font-bold text-white mt-1">{settlementInfo.gross.toLocaleString()}원</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <span className="text-slate-400 text-xs">원천징수세액 (소득세 3% + 지방소득세 0.3%)</span>
              <div className="text-lg font-bold text-rose-400 mt-1">-{settlementInfo.tax.toLocaleString()}원</div>
            </div>
            <div className="rounded-xl border border-emerald-900/40 bg-emerald-950/20 p-4">
              <span className="text-emerald-400 text-xs font-semibold">최종 실 입금액 (Net)</span>
              <div className="text-xl font-extrabold text-emerald-300 mt-1">{settlementInfo.net.toLocaleString()}원</div>
            </div>
          </div>
        </div>

        {/* 이의 제기 모달 */}
        {showDisputeModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4 text-xs">
              <h3 className="text-sm font-bold text-white">정산 내역 이의 제기</h3>
              <p className="text-slate-400">누락된 계약 또는 추천 고객 귀속 관련 사유를 상세히 입력해주세요.</p>

              <textarea
                rows={4}
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                placeholder="예: 8월 24일 유입된 김*수 고객 렌탈 계약 수수료가 반영되지 않았습니다."
                className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 text-slate-200 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowDisputeModal(false)}
                  className="rounded-xl bg-slate-800 px-3 py-2 text-slate-300 hover:text-white"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={handleDisputeSubmit}
                  className="rounded-xl bg-cyan-600 px-4 py-2 font-bold text-white hover:bg-cyan-500"
                >
                  접수하기
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PartnerLayout>
  );
};
export default PartnerSettlement;
