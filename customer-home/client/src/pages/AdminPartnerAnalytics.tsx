import { BarChart3, BellRing, ClipboardCheck, MousePointerClick, Send, Users } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { PartnerLeaderboard } from "@/components/admin/PartnerLeaderboard";
import AdminShell from "./AdminShell";
import { fmtKst } from "@/lib/adminDate";
import "./AdminPartnerStyles.css";

const metrics = [
  { key: "visits", label: "방문", icon: Users, tone: "blue" },
  { key: "ctaClicks", label: "신청 버튼 클릭", icon: MousePointerClick, tone: "cyan" },
  { key: "formStarts", label: "신청 시작", icon: ClipboardCheck, tone: "navy" },
  { key: "submitted", label: "신청 접수", icon: Send, tone: "green" },
] as const;

function AnalyticsContent() {
  const analytics = trpc.partnerAdmin.analytics.useQuery({ days: 30 });
  const notifications = trpc.partnerAdmin.notifications.useQuery();
  const leaderboard = trpc.partnerCampaign.leaderboard.useQuery();
  const utils = trpc.useUtils();
  const readNotification = trpc.partnerAdmin.readNotification.useMutation({
    onSuccess: () => utils.partnerAdmin.notifications.invalidate(),
    onError: (error) => toast.error(error.message || "요청에 실패했습니다. 잠시 후 다시 시도해 주세요."),
  });

  const data = analytics.data;
  const visits = data?.visits ?? 0;
  const submitted = data?.submitted ?? 0;
  const conversion = visits > 0 ? Math.round((submitted / visits) * 1000) / 10 : 0;

  return (
    <div className="partner-screen">
      <div className="partner-heading">
        <div>
          <h1>장팀장렌탈 운영 분석</h1>
          <span>실제 유입과 지원 신청 데이터를 실시간으로 확인합니다.</span>
        </div>
        <div className="partner-chip">
          <BarChart3 size={16} /> 실시간 집계
        </div>
      </div>

      {analytics.isLoading ? (
        <ExperienceState
          kind="loading"
          title="운영 지표를 불러오고 있어요."
          description="최근 30일의 유입과 지원 신청 데이터를 집계하고 있습니다."
        />
      ) : analytics.isError ? (
        <ExperienceState
          kind="error"
          title="운영 지표를 불러오지 못했어요."
          description="잠시 후 다시 시도하거나 네트워크 상태를 확인해 주세요."
          actionLabel={ADMIN_STATE_TEXT.retry}
          onAction={() => analytics.refetch()}
        />
      ) : (
        <>
          {data?.visits === null && (
            <p style={{ color: "var(--admin-text-muted)", fontSize: "0.85rem", marginBottom: "1rem" }}>
              장팀장렌탈 사이트 방문 수는 회사 전체 수치라 대표만 볼 수 있습니다
            </p>
          )}
          <div className="metric-grid">
            {metrics.map(({ key, label, icon: Icon, tone }) => (
              <article key={key} className={`metric-card ${tone}`}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <p>{label}</p>
                  <Icon size={18} />
                </div>
                <strong>{data?.[key] === null ? "—" : (data?.[key] ?? 0)}</strong>
              </article>
            ))}
            <article className="metric-card coral">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <p>신청 전환율</p>
                <BarChart3 size={18} />
              </div>
              <strong>{data?.visits === null ? "—" : `${conversion}%`}</strong>
            </article>
          </div>

          <section className="partner-section">
            <div className="partner-section-heading">
              <div>
                <h2>추천 코드별 신청 현황</h2>
                <p>최근 30일 동안 추천인 코드로 들어온 고객 상담 건수입니다.</p>
              </div>
            </div>
            {data?.referralLeads && data.referralLeads.length > 0 ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "0.75rem" }}>
                {data.referralLeads.map((row) => (
                  <div
                    key={row.code ?? "direct"}
                    style={{
                      padding: "0.75rem 1rem",
                      border: "1px solid #e8e2da",
                      borderRadius: "6px",
                      background: "var(--admin-bg)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>{row.code || "직접 유입"}</span>
                    <strong style={{ color: "var(--admin-accent-text)" }}>{row.count}건</strong>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: "center", color: "var(--admin-text-muted)", padding: "1.5rem 0" }}>
                최근 30일 동안 연결된 추천 코드 신청 데이터가 없습니다.
              </div>
            )}
          </section>

          <div style={{ marginTop: "1.5rem" }}>
            <PartnerLeaderboard topPartners={leaderboard.data?.topPartners} inactivePartners={leaderboard.data?.inactivePartners} />
          </div>

          <section className="partner-section">
            <div className="partner-section-heading">
              <div>
                <h2 style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <BellRing size={16} /> 운영 알림
                </h2>
                <p>확인 필요한 주요 리드 및 장팀장렌탈 활동 알림입니다.</p>
              </div>
            </div>
            {notifications.data && notifications.data.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {notifications.data.map((item) => (
                  <article
                    key={item.id}
                    style={{
                      padding: "0.75rem 1rem",
                      border: "1px solid #e8e2da",
                      borderRadius: "6px",
                      background: "var(--admin-card)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <strong style={{ display: "block", fontSize: "0.9rem" }}>{item.title}</strong>
                      <p style={{ margin: "0.2rem 0", fontSize: "0.85rem", color: "var(--admin-text-muted)" }}>{item.body}</p>
                      <small style={{ color: "var(--admin-text-muted)" }}>
                        {fmtKst(item.createdAt, { dateStyle: "medium", timeStyle: "short" })}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="partner-btn-outline"
                      onClick={() => readNotification.mutate({ id: item.id })}
                      disabled={readNotification.isPending}
                    >
                      확인
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: "center", color: "var(--admin-text-muted)", padding: "1.5rem 0" }}>
                확인할 새 운영 알림이 없습니다.
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export function AdminPartnerAnalyticsContent() {
  return <AnalyticsContent />;
}

export function AdminPartnerAnalyticsPage() {
  return (
    <AdminShell eyebrow="PARTNERS" title="장팀장렌탈 운영 분석">
      <AdminPartnerAnalyticsContent />
    </AdminShell>
  );
}

export { AdminPartnerAnalyticsContent as AdminPartnerAnalytics };
export default AdminPartnerAnalyticsPage;

