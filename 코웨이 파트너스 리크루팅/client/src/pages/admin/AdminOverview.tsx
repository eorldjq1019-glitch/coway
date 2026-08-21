import { BarChart3, BellRing, ClipboardCheck, MousePointerClick, Send, Users } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import AdminShell from "./AdminShell";

const metrics = [
  { key: "visits", label: "방문", icon: Users, tone: "blue" },
  { key: "ctaClicks", label: "상담 버튼 클릭", icon: MousePointerClick, tone: "cyan" },
  { key: "formStarts", label: "신청 시작", icon: ClipboardCheck, tone: "navy" },
  { key: "submitted", label: "신청 접수", icon: Send, tone: "green" },
] as const;

function OverviewContent() {
  const analytics = trpc.admin.analytics.useQuery({ days: 30 });
  const notifications = trpc.staff.notifications.useQuery();
  const utils = trpc.useUtils();
  const readNotification = trpc.staff.readNotification.useMutation({ onSuccess: () => utils.staff.notifications.invalidate() });
  const data = analytics.data;
  const conversion = data?.visits ? Math.round((data.submitted / data.visits) * 1000) / 10 : 0;
  return <div className="admin-screen"><div className="admin-heading"><div><p>LAST 30 DAYS</p><h1>운영 개요</h1><span>실제 유입과 상담 신청 데이터를 확인합니다.</span></div><div className="admin-chip"><BarChart3 size={16} /> 실시간 집계</div></div>
    {analytics.isLoading ? <ExperienceState kind="loading" title="운영 지표를 불러오고 있어요." description="최근 30일의 유입과 상담 신청 데이터를 집계하고 있습니다." className="admin-state-card" /> : analytics.isError ? <ExperienceState kind="error" title="운영 지표를 불러오지 못했어요." description="잠시 후 다시 시도하거나 네트워크 상태를 확인해 주세요." actionLabel="다시 시도" onAction={() => analytics.refetch()} className="admin-state-card" /> : <><div className="metric-grid">{metrics.map(({ key, label, icon: Icon, tone }) => <article key={key} className={`metric-card ${tone}`}><span><Icon size={18} /></span><p>{label}</p><strong>{data?.[key] ?? 0}</strong></article>)}<article className="metric-card coral"><span><BarChart3 size={18} /></span><p>방문 대비 신청 전환율</p><strong>{conversion}%</strong></article></div>
      <section className="admin-section"><div className="admin-section-head"><div><p>REFERRAL PERFORMANCE</p><h2>추천 코드별 신청</h2></div></div>{data?.referralLeads.length ? <div className="referral-performance">{data.referralLeads.map((row) => <div key={row.code ?? "direct"}><span>{row.code || "직접 유입"}</span><strong>{row.count}<small>건</small></strong></div>)}</div> : <div className="admin-empty">최근 30일 동안 연결된 추천 코드 신청 데이터가 없습니다.</div>}</section><section className="admin-section"><div className="admin-section-head"><div><p>OPERATION ALERTS</p><h2><BellRing size={16} /> 운영 알림</h2></div></div>{notifications.data?.length ? <div className="notification-list">{notifications.data.map((item) => <article key={item.id}><div><strong>{item.title}</strong><p>{item.body}</p><time>{new Date(item.createdAt).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" })}</time></div><button type="button" onClick={() => readNotification.mutate({ id: item.id })}>확인</button></article>)}</div> : <div className="admin-empty">확인할 새 운영 알림이 없습니다.</div>}</section>
    </>}</div>;
}

export default function AdminOverview() { return <AdminShell><OverviewContent /></AdminShell>; }
