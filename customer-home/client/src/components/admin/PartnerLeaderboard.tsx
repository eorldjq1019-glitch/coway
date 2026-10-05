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
  topPartners = [],
  inactivePartners = [],
  className = "",
}) => {
  const { t } = useI18n();

  return (
    <div className={`grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs text-[var(--admin-text-main)] ${className}`}>
      {/* 우수 파트너 랭킹 */}
      <div className="lg:col-span-2 rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 backdrop-blur-sm space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[var(--admin-warning-text)]" />
            <div>
              <h4 className="text-sm font-bold text-[var(--admin-text-main)]">{t("leaderboard.title")}</h4>
              <p className="text-[11px] text-[var(--admin-text-muted)]">{t("leaderboard.subtitle")}</p>
            </div>
          </div>
          <span className="rounded-full bg-[var(--admin-warning-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--admin-warning-text)] ring-1 ring-[var(--admin-warning-border)]">
            Top 3 Leaders
          </span>
        </div>

        <div className="space-y-2.5">
          {topPartners.length === 0 ? (
            <p className="py-6 text-center text-[var(--admin-text-muted)] text-xs">우수 파트너 데이터가 없습니다.</p>
          ) : (
            topPartners.map((item) => (
            <div
              key={item.rank}
              className="flex items-center justify-between rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-3.5"
            >
              <div className="flex items-center gap-3">
                <span className={`flex h-7 w-7 items-center justify-center rounded-lg font-bold text-xs ${
                  item.rank === 1 ? "bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)] border border-[var(--admin-warning-border)]" :
                  item.rank === 2 ? "bg-[var(--admin-card)] text-[var(--admin-text-muted)] border border-[var(--admin-card-border)]" :
                  "bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)] border border-[var(--admin-warning-border)]"
                }`}>
                  {item.rank}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[var(--admin-text-main)] text-sm">{item.name}</span>
                    <span className="font-mono text-[11px] text-[var(--admin-accent-text)] bg-[var(--admin-accent-glow)] px-1.5 py-0.5 rounded border border-[var(--admin-card-border)]">
                      {item.code}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--admin-text-muted)] mt-0.5">
                    유입 {item.leads}명 · 계약 체결 {item.closed}건
                  </div>
                </div>
              </div>

              <div className="text-right">
                <div className="text-xs font-extrabold text-[var(--admin-success-text)]">
                  {item.amount.toLocaleString()}원
                </div>
                <div className="text-[11px] text-[var(--admin-text-muted)]">당월 발생 수수료</div>
              </div>
            </div>
          )))
        }
        </div>
      </div>

      {/* 30일 이상 무활동 파트너 관리 */}
      <div className="rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 backdrop-blur-sm space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
          <div className="flex items-center gap-2">
            <UserX className="h-5 w-5 text-[var(--admin-danger-text)]" />
            <div>
              <h4 className="text-sm font-bold text-[var(--admin-text-main)]">{t("leaderboard.inactiveTitle")}</h4>
              <p className="text-[11px] text-[var(--admin-text-muted)]">{t("leaderboard.inactiveSubtitle")}</p>
            </div>
          </div>
          <span className="rounded-full bg-[var(--admin-danger-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--admin-danger-text)]">
            {inactivePartners.length}명
          </span>
        </div>

        <div className="space-y-2">
          {inactivePartners.length === 0 ? (
            <p className="py-6 text-center text-[var(--admin-text-muted)] text-xs">무활동 파트너가 없습니다.</p>
          ) : (
            inactivePartners.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2.5"
              >
                <div>
                  <div className="font-semibold text-[var(--admin-text-main)]">{p.label || "파트너"}</div>
                  <div className="font-mono text-[11px] text-[var(--admin-text-muted)]">{p.code}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[var(--admin-danger-soft)] px-2 py-0.5 text-[11px] text-[var(--admin-danger-text)] border border-[var(--admin-danger-border)]">
                    {p.inactiveDays ?? 30}일 미유입
                  </span>
                  <button
                    type="button"
                    className="rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2 py-1 text-[11px] text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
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
