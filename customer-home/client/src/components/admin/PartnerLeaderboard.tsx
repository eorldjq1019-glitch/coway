import React from "react";
import { Trophy, Award, UserX, Clock, ArrowUpRight, ShieldAlert } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";

export interface TopPartner {
  rank: number;
  name: string;
  code: string;
  leads: number;
  closed: number;
  amount: number;
}

export interface InactivePartner {
  id: string;
  label?: string;
  code?: string;
  inactiveDays?: number;
}

export interface PartnerLeaderboardProps {
  topPartners?: TopPartner[];
  inactivePartners?: InactivePartner[];
  className?: string;
}

export const PartnerLeaderboard: React.FC<PartnerLeaderboardProps> = ({
  topPartners = [
    { rank: 1, name: "김*호", code: "CW_KIM_01", leads: 42, closed: 18, amount: 2160000 },
    { rank: 2, name: "박*진", code: "CW_PARK_08", leads: 35, closed: 14, amount: 1680000 },
    { rank: 3, name: "이*수", code: "CW_LEE_03", leads: 28, closed: 11, amount: 1320000 },
  ],
  inactivePartners = [
    { id: "p-inact-1", label: "최*우", code: "CW_CHOI_11", inactiveDays: 34 },
    { id: "p-inact-2", label: "정*아", code: "CW_JUNG_04", inactiveDays: 45 },
  ],
  className = "",
}) => {
  const { t } = useI18n();

  return (
    <div className={`grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs text-slate-200 ${className}`}>
      {/* 우수 파트너 랭킹 */}
      <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-400" />
            <div>
              <h4 className="text-sm font-bold text-white">{t("leaderboard.title")}</h4>
              <p className="text-[11px] text-slate-400">{t("leaderboard.subtitle")}</p>
            </div>
          </div>
          <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300 ring-1 ring-amber-500/30">
            Top 3 Leaders
          </span>
        </div>

        <div className="space-y-2.5">
          {topPartners.map((item) => (
            <div
              key={item.rank}
              className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/70 p-3.5"
            >
              <div className="flex items-center gap-3">
                <span className={`flex h-7 w-7 items-center justify-center rounded-lg font-bold text-xs ${
                  item.rank === 1 ? "bg-amber-500/20 text-amber-400 border border-amber-500/30" :
                  item.rank === 2 ? "bg-slate-500/20 text-slate-300 border border-slate-500/30" :
                  "bg-orange-500/20 text-orange-400 border border-orange-500/30"
                }`}>
                  {item.rank}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-sm">{item.name}</span>
                    <span className="font-mono text-[10px] text-cyan-400 bg-cyan-950/50 px-1.5 py-0.5 rounded border border-cyan-800/40">
                      {item.code}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    유입 {item.leads}명 · 계약 체결 {item.closed}건
                  </div>
                </div>
              </div>

              <div className="text-right">
                <div className="text-xs font-extrabold text-emerald-400">
                  {item.amount.toLocaleString()}원
                </div>
                <div className="text-[10px] text-slate-500">당월 발생 수수료</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 30일 이상 무활동 파트너 관리 */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <UserX className="h-5 w-5 text-rose-400" />
            <div>
              <h4 className="text-sm font-bold text-white">{t("leaderboard.inactiveTitle")}</h4>
              <p className="text-[11px] text-slate-400">{t("leaderboard.inactiveSubtitle")}</p>
            </div>
          </div>
          <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
            {inactivePartners.length}명
          </span>
        </div>

        <div className="space-y-2">
          {inactivePartners.length === 0 ? (
            <p className="py-6 text-center text-slate-500 text-xs">무활동 파트너가 없습니다.</p>
          ) : (
            inactivePartners.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-2.5"
              >
                <div>
                  <div className="font-semibold text-slate-200">{p.label || "파트너"}</div>
                  <div className="font-mono text-[10px] text-slate-500">{p.code}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-rose-950/60 px-2 py-0.5 text-[10px] text-rose-400 border border-rose-900/40">
                    {p.inactiveDays ?? 30}일 미유입
                  </span>
                  <button
                    type="button"
                    className="rounded-lg bg-slate-800 px-2 py-1 text-[10px] text-slate-300 hover:text-white"
                  >
                    재활성
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
export default PartnerLeaderboard;
