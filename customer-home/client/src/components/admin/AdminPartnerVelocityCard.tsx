import React from "react";
import { TrendingUp, Award, Zap, ChevronRight, Target } from "lucide-react";

interface AdminPartnerVelocityCardProps {
  partnerName: string;
  currentTier: string;
  nextTier: string;
  contractsThisMonth: number;
  targetContracts: number;
  growthRatePercent?: number; // 전월/전주 대비 성장률 %
}

/**
 * [W2 논문 기반 파트너스 성장률 & 마일스톤 게이미피케이션 카드]
 * Deci & Ryan (1985) & Deterding et al. (2011)
 * - 전체 랭킹의 박탈감을 방지하고 개인별 성장률(+150%)과 '1건 남음' 시각화
 */
export function AdminPartnerVelocityCard({
  partnerName,
  currentTier,
  nextTier,
  contractsThisMonth,
  targetContracts,
  growthRatePercent = 145,
}: AdminPartnerVelocityCardProps) {
  const remaining = Math.max(0, targetContracts - contractsThisMonth);
  const progressPercent = Math.min(100, Math.round((contractsThisMonth / Math.max(1, targetContracts)) * 100));

  return (
    <div className="p-4 bg-gradient-to-br from-slate-900 via-indigo-950/40 to-slate-900 border border-indigo-800/40 rounded-xl text-slate-100 shadow-md">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-600/30 border border-indigo-500/50 flex items-center justify-center text-indigo-300">
            <Award size={18} />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-200">{partnerName} 플래너님</h4>
            <span className="text-[10px] text-indigo-400 font-semibold uppercase">{currentTier} 등급</span>
          </div>
        </div>

        <div className="flex items-center gap-1 px-2 py-0.5 bg-emerald-950/80 border border-emerald-600/50 rounded-full text-[11px] font-bold text-emerald-400">
          <TrendingUp size={12} />
          <span>성장률 +{growthRatePercent}%</span>
        </div>
      </div>

      {/* 마일스톤 진척도 프로그레스 바 */}
      <div className="space-y-1.5 mb-3">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-400 flex items-center gap-1">
            <Target size={12} className="text-indigo-400" />
            <span>다음 목표 ({nextTier})</span>
          </span>
          <span className="font-bold text-indigo-300">
            {contractsThisMonth} / {targetContracts}건 ({progressPercent}%)
          </span>
        </div>

        <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-700/60">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 rounded-full transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* 1건 남음 즉각적 동기부여 피드백 */}
      <div className="p-2.5 bg-indigo-950/60 border border-indigo-700/40 rounded-lg flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5">
          <Zap size={14} className="text-amber-400 animate-pulse fill-amber-400/30" />
          <span className="text-slate-200 text-[11px]">
            {remaining === 0 ? (
              <span className="text-emerald-400 font-bold">🎉 이번 달 {nextTier} 승급 요건 100% 달성!</span>
            ) : (
              <span>
                이번 달 <strong className="text-amber-300 underline font-bold">{remaining}건만 더 계약</strong>하면 {nextTier} 승급!
              </span>
            )}
          </span>
        </div>
        <ChevronRight size={14} className="text-slate-400" />
      </div>
    </div>
  );
}
