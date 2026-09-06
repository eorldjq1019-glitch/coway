import { useState } from "react";
import { Award, Target, TrendingUp, Trophy, Sparkles, DollarSign, ChevronRight } from "lucide-react";
import { trpc } from "@/lib/trpc";
import AdminShell from "./AdminShell";
import "./AdminPlannerMbo.css";

export default function AdminPlannerMbo() {
  const mboQuery = trpc.plannerMbo.list.useQuery();
  const planners = mboQuery.data || [];

  const tierColors: Record<string, string> = {
    DIAMOND: "#60a5fa",
    PLATINUM: "#34d399",
    GOLD: "#fbbf24",
    SILVER: "#94a3b8",
    BRONZE: "#fb923c",
  };

  const totalContracts = planners.reduce((acc, p) => acc + p.currentCount, 0);
  const totalRevenue = planners.reduce((acc, p) => acc + p.currentRevenue, 0);

  return (
    <AdminShell
      title="플래너 MBO 목표 & 인센티브 챌린지"
      eyebrow="COWAY PLANNER MBO REWARD HUB"
    >
      <div className="mbo-dashboard-shell">
        <div style={{ padding: "12px 16px", background: "#fef3c7", border: "1px solid #fde68a", borderRadius: "8px", color: "#92400e", marginBottom: "16px", fontSize: "13px", fontWeight: 600 }}>
          ⚠️ 현재 플래너 MBO 챌린지 기능은 실데이터 연동 준비 중입니다.
        </div>
        {/* 상단 통계 카드 */}
        <section className="mbo-summary-row">
          <div className="mbo-stat-card primary">
            <div>
              <span className="stat-label">당월 지점 총 렌탈 체결</span>
              <strong>{totalContracts.toLocaleString()} 건</strong>
            </div>
            <Trophy size={28} className="stat-icon" />
          </div>
          <div className="mbo-stat-card">
            <div>
              <span className="stat-label">당월 지점 렌탈 누적 매출</span>
              <strong>{(totalRevenue / 10000).toLocaleString()} 만원</strong>
            </div>
            <DollarSign size={28} className="stat-icon" />
          </div>
          <div className="mbo-stat-card">
            <div>
              <span className="stat-label">당월 챌린지 1위 챔피언</span>
              <strong>{planners[0]?.plannerName || "—"}</strong>
              <small style={{ color: "#34d399" }}>
                달성률 {planners[0] && planners[0].targetCount > 0 ? `${Math.round((planners[0].currentCount / planners[0].targetCount) * 100)}%` : "—"} 🚀
              </small>
            </div>
            <Sparkles size={28} className="stat-icon" />
          </div>
        </section>

        {/* 플래너별 리더보드 & MBO 달성률 카드 */}
        <section className="mbo-leaderboard-section">
          <div className="section-title-row">
            <h3><Award size={18} /> 지점 플래너 렌탈 챔피언 리더보드</h3>
            <span className="live-pill">실시간 집계 중</span>
          </div>

          <div className="mbo-cards-grid">
            {planners.length === 0 ? (
              <div style={{ textAlign: "center", color: "#888", padding: "2rem 0", gridColumn: "1/-1" }}>
                등록된 플래너 MBO 데이터가 없습니다.
              </div>
            ) : (
              planners.map((p, idx) => {
              const rate = Math.round((p.currentCount / p.targetCount) * 100);
              const color = tierColors[p.tier] || "#34d399";
              return (
                <div key={p.plannerId} className="mbo-card">
                  <div className="card-top">
                    <div className="rank-badge">#{idx + 1}</div>
                    <div className="planner-info">
                      <h4>{p.plannerName}</h4>
                      <span className="tier-tag" style={{ borderColor: color, color }}>
                        {p.tier} ({Math.round(p.bonusRate * 100)}% 보너스)
                      </span>
                    </div>
                  </div>

                  <div className="gauge-wrap">
                    <div className="gauge-labels">
                      <span>목표 {p.targetCount}건 중 <b>{p.currentCount}건 체결</b></span>
                      <strong style={{ color }}>{rate}%</strong>
                    </div>
                    <div className="gauge-track">
                      <div className="gauge-bar" style={{ width: `${Math.min(100, rate)}%`, background: color }} />
                    </div>
                  </div>

                  <div className="payout-row">
                    <span>3.3% 정산 후 예상 수령액:</span>
                    <strong>{p.estimatedPayout.toLocaleString()} 원</strong>
                  </div>
                </div>
              );
            }))}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
