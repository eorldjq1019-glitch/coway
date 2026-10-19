import React, { useMemo, useState } from "react";
import { Users, Filter, BarChart3, Globe, Smartphone, ArrowUpRight, Sparkles } from "lucide-react";
import AdminShell from "./AdminShell";
import { trpc } from "@/lib/trpc";
import { BarChart } from "@/components/admin/charts/BarChart";
import { FunnelBars } from "@/components/admin/charts/FunnelBars";
import { Button } from "@/components/ui/button";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { visitorRange } from "@/lib/visitorRange";
import { STAFF_TEXT } from "@/lib/staffText";

export function AdminVisitorAnalytics() {
  const [app, setApp] = useState<"customer" | "partners">("customer");
  const [days, setDays] = useState<number>(7);

  const { from, to } = useMemo(() => visitorRange(days, Date.now()), [days]);

  const summaryQuery = trpc.analytics.summary.useQuery({ app, from, to });
  const data = summaryQuery.data;

  const dailyBarData = (data?.daily || []).map((d: any) => ({
    label: d.date,
    value: d.uniqueVisitors,
  }));

  return (
    <AdminShell eyebrow="VISITOR BEHAVIOR" title="방문자 행동 분석">
      <div style={{ maxWidth: "1200px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "20px" }}>
        {/* 상단 컨트롤 바 */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <div style={{ display: "flex", gap: "6px" }}>
            <Button
              size="sm"
              variant={app === "customer" ? "default" : "outline"}
              onClick={() => setApp("customer")}
              style={app === "customer" ? { background: "var(--admin-accent)", color: "var(--admin-on-accent)" } : undefined}
            >
              옛 3D 쇼룸 (Customer)
            </Button>
            <Button
              size="sm"
              variant={app === "partners" ? "default" : "outline"}
              onClick={() => setApp("partners")}
              style={app === "partners" ? { background: "var(--admin-accent)", color: "var(--admin-on-accent)" } : undefined}
            >
              세컨드잡 모집 (Partners)
            </Button>
          </div>

          <div style={{ display: "flex", gap: "6px" }}>
            {[7, 14, 30].map((d) => (
              <Button
                key={d}
                size="sm"
                variant={days === d ? "default" : "outline"}
                onClick={() => setDays(d)}
                style={{ fontSize: "11px", height: "28px" }}
              >
                최근 {d}일
              </Button>
            ))}
          </div>
        </div>

        {summaryQuery.isLoading ? (
          <ExperienceState kind="loading" title="방문자 분석 데이터 불러오는 중" description="방문자 행동 데이터를 분석하고 있습니다..." />
        ) : summaryQuery.isError ? (
          <ExperienceState kind="error" title={ADMIN_STATE_TEXT.loadFailTitle} description={ADMIN_STATE_TEXT.loadFailDesc} actionLabel={ADMIN_STATE_TEXT.retry} onAction={() => summaryQuery.refetch()} />
        ) : !data || data.totalEvents === 0 ? (
          <ExperienceState kind="empty" title="체류 기록이 없습니다" description="해당 기간 동안 수집된 방문자 데이터가 없습니다." />
        ) : (
          <>
            {/* 핵심 KPI 4종 카드 */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
          <div style={{ background: "var(--admin-card)", padding: "16px", borderRadius: "10px", border: "1px solid var(--admin-card-border)" }}>
            <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>총 이벤트 건수</span>
            <p style={{ fontSize: "24px", fontWeight: 800, color: "var(--admin-text-main)", margin: "6px 0 0" }}>
              {(data?.totalEvents || 0).toLocaleString()}건
            </p>
          </div>
          <div style={{ background: "var(--admin-card)", padding: "16px", borderRadius: "10px", border: "1px solid var(--admin-card-border)" }}>
            <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>순 방문자 수 (Unique SID)</span>
            <p style={{ fontSize: "24px", fontWeight: 800, color: "var(--admin-accent-text)", margin: "6px 0 0" }}>
              {(data?.uniqueVisitors || 0).toLocaleString()}명
            </p>
          </div>
          <div style={{ background: "var(--admin-card)", padding: "16px", borderRadius: "10px", border: "1px solid var(--admin-card-border)" }}>
            <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>{STAFF_TEXT.revisitLabel}</span>
            <p style={{ fontSize: "24px", fontWeight: 800, color: "var(--admin-success-text)", margin: "6px 0 0" }}>
              {data?.revisitRate || 0}%
            </p>
          </div>
          <div style={{ background: "var(--admin-card)", padding: "16px", borderRadius: "10px", border: "1px solid var(--admin-card-border)" }}>
            <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>최종 전환율</span>
            <p style={{ fontSize: "24px", fontWeight: 800, color: "var(--admin-warning-text)", margin: "6px 0 0" }}>
              {data?.funnel?.[data.funnel.length - 1]?.conversionRate || 0}%
            </p>
          </div>
        </div>

        {/* 차트 2열 (방문 트렌드 & 전환 퍼널) */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "16px" }}>
          <div style={{ background: "var(--admin-card)", padding: "20px", borderRadius: "12px", border: "1px solid var(--admin-card-border)" }}>
            <h3 style={{ fontSize: "14px", fontWeight: 700, color: "var(--admin-text-main)", marginBottom: "14px", display: "flex", alignItems: "center", gap: "6px" }}>
              <BarChart3 size={16} color="var(--admin-accent-text)" /> 일별 순 방문자 트렌드
            </h3>
            <BarChart data={dailyBarData} height={200} barColor="var(--admin-accent-text)" />
          </div>

          <div style={{ background: "var(--admin-card)", padding: "20px", borderRadius: "12px", border: "1px solid var(--admin-card-border)" }}>
            <h3 style={{ fontSize: "14px", fontWeight: 700, color: "var(--admin-text-main)", marginBottom: "14px", display: "flex", alignItems: "center", gap: "6px" }}>
              <Filter size={16} color="var(--admin-success)" /> 고객 여정 전환 퍼널
            </h3>
            <FunnelBars data={data?.funnel || []} />
          </div>
        </div>

        {/* 씬/섹션 체류 상위 10 & 기기/유입 요약 */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "16px" }}>
          <div style={{ background: "var(--admin-card)", padding: "20px", borderRadius: "12px", border: "1px solid var(--admin-card-border)" }}>
            <h3 style={{ fontSize: "14px", fontWeight: 700, color: "var(--admin-text-main)", marginBottom: "14px" }}>
              옛 3D 쇼룸 · 인기 씬/섹션 체류 상위
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {(data?.topScenes || []).length === 0 ? (
                <span style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>체류 기록이 없습니다.</span>
              ) : (
                data?.topScenes.map((s: any, i: number) => (
                  <div key={s.name} style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                    <span style={{ color: "var(--admin-card-border)" }}>{i + 1}. {s.name}</span>
                    <span style={{ color: "var(--admin-text-muted)" }}>{s.views}회 (평균 {s.avgDwellSec}초)</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div style={{ background: "var(--admin-card)", padding: "20px", borderRadius: "12px", border: "1px solid var(--admin-card-border)" }}>
            <h3 style={{ fontSize: "14px", fontWeight: 700, color: "var(--admin-text-main)", marginBottom: "14px" }}>
              유입 및 기기 통계
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "12px" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--admin-text-muted)" }}>모바일 / 데스크톱</span>
                <span style={{ color: "var(--admin-text-main)" }}>
                  모바일 {data?.devices?.mobile || 0} / PC {data?.devices?.desktop || 0}
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--admin-text-muted)" }}>직접 유입</span>
                <span style={{ color: "var(--admin-text-main)" }}>{data?.sources?.direct || 0}건</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--admin-text-muted)" }}>UTM 마케팅 캠페인</span>
                <span style={{ color: "var(--admin-text-main)" }}>{data?.sources?.utm || 0}건</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--admin-text-muted)" }}>세컨드잡 / 견적 공유</span>
                <span style={{ color: "var(--admin-text-main)" }}>
                  파트너 {(data?.sources?.referral || 0)} / 공유 {(data?.sources?.share || 0)}
                </span>
              </div>
            </div>
          </div>
        </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
export default AdminVisitorAnalytics;
