import { useMemo } from "react";
import { CheckCircle2, Circle, Clock3, ExternalLink, MessageCircle, RefreshCw } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { customerJourneySteps, getAssigneeGuide, getCustomerJourney, type CustomerLeadStatus } from "@/lib/customerJourney";
import { ExperienceState } from "@/components/ExperienceState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { SiteFooter } from "@/components/SiteFooter";

const checklistSteps = [{ key: "profile", title: "공식대리점 활동 기본 정보 확인" }, { key: "education", title: "시작 자료 확인" }, { key: "app", title: "공식대리점 전용 앱 설치" }, { key: "first-share", title: "첫 추천 링크 공유" }];

export default function CustomerPortal() {
  const token = useMemo(() => new URLSearchParams(window.location.search).get("token") ?? "", []);
  const portal = trpc.public.customerPortal.useQuery({ token }, { enabled: Boolean(token) });
  const utils = trpc.useUtils();
  const toggle = trpc.public.onboardingToggle.useMutation({ onSuccess: () => utils.public.customerPortal.invalidate({ token }) });
  if (!token) {
    return (
      <main className="customer-page">
        <div className="customer-card customer-dashboard customer-info-card">
          <header className="text-center mb-6">
            <p className="text-xs font-bold text-[#797979] mb-1">COWAY SECOND JOB</p>
            <h1 className="text-2xl font-bold text-foreground mb-2">공식대리점 상담 포털 안내</h1>
            <span className="text-xs sm:text-sm text-[#797979]">
              상담 신청 현황과 맞춤 활동 가이드를 확인하실 수 있습니다.
            </span>
          </header>
          <div className="customer-status flex items-center gap-3 p-4 rounded-[16px] bg-[#fafbfc] border border-[oklab(0_0_0/0.06)] mb-6">
            <span className="w-10 h-10 rounded-[12px] bg-[#e8f1ff] text-foreground flex items-center justify-center flex-shrink-0">
              <MessageCircle size={20} />
            </span>
            <div>
              <strong className="block text-sm font-bold text-foreground">상담 전용 링크 안내</strong>
              <p className="text-xs text-[#797979] m-0">상담 안내 문자에 담긴 링크로 접속해 주세요.</p>
            </div>
          </div>
          <div className="customer-actions flex flex-col sm:flex-row gap-3">
            <a href="/apply" className="rainbow-outline flex-1 py-3 px-4 rounded-full text-center text-sm font-bold text-foreground no-underline">
              상담 신청하기
            </a>
            <a href="/tools" className="flex-1 py-3 px-4 rounded-full text-center text-xs font-semibold text-foreground border border-[#dedede] hover:bg-[#fafbfc] no-underline flex items-center justify-center gap-1">
              활동 도구 둘러보기
            </a>
          </div>
        </div>
        <SiteFooter />
      </main>
    );
  }
  if (portal.isLoading) return <main className="customer-page"><div className="customer-card customer-empty-card customer-skeleton"><LoadingSkeleton lines={5} /></div></main>;
  if (portal.isError) return <main className="customer-page"><div className="customer-card"><ExperienceState kind="error" title="신청 정보를 불러오지 못했어요." description="네트워크 상태를 확인한 뒤 다시 시도해 주세요." actionLabel="다시 시도" onAction={() => portal.refetch()} /></div></main>;
  if (!portal.data) return <main className="customer-page"><div className="customer-card customer-empty-card" role="alert"><MessageCircle size={28} /><h1>유효하지 않은 확인 링크입니다.</h1><p>링크가 만료되었거나 신청 정보를 찾을 수 없습니다. 새 상담이 필요하면 아래에서 다시 신청해 주세요.</p><a href="/apply">새 상담 신청하기</a></div></main>;
  const completed = new Set(portal.data.progress.filter((item) => item.completedAt).map((item) => item.taskKey)); const lead = portal.data.lead; const journey = getCustomerJourney(lead.status as CustomerLeadStatus); const assigneeGuide = getAssigneeGuide(lead.assigneeName); const followUpLabel = lead.nextFollowUpAt ? new Date(lead.nextFollowUpAt).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" }) : null;
  return <main className="customer-page"><div className="customer-card customer-dashboard"><header><p>COWAY SECOND JOB</p><h1>상담 신청 현황</h1><span>신청 이후의 다음 단계를 이곳에서 확인해 보세요.</span></header><section className="customer-status"><span><MessageCircle size={18} /></span><div><small>현재 상태</small><strong>{journey.label}</strong><p>희망 시간: {lead.preferredTimeSlot ?? lead.preferredTime} · {lead.preferredContactMethod}</p></div></section><section className="customer-action-highlight"><div><small>지금 확인할 내용</small><strong>{journey.nextAction}</strong><p>{followUpLabel ? `다음 안내 예정: ${followUpLabel}` : journey.detail}</p><p className="customer-assignee-guide">{assigneeGuide}</p></div>{followUpLabel ? <Clock3 size={20} /> : <CheckCircle2 size={20} />}</section><section className="customer-journey" aria-label="상담 신청 진행 단계"><div><h2>신청 진행 단계</h2><span>{journey.index + 1}/{customerJourneySteps.length}</span></div><ol>{customerJourneySteps.map((step, index) => <li className={index < journey.index ? "completed" : index === journey.index ? "current" : ""} key={step.title}>{index < journey.index ? <CheckCircle2 size={18} /> : <Circle size={18} />}<span><strong>{step.title}</strong><small>{step.description}</small></span></li>)}</ol></section><section className="customer-progress"><div><h2>활동 시작 체크리스트</h2><span>{completed.size}/{checklistSteps.length} 완료</span></div><ol>{checklistSteps.map((step) => <li key={step.key}><button type="button" aria-pressed={completed.has(step.key)} disabled={toggle.isPending} onClick={() => toggle.mutate({ token, taskKey: step.key, completed: !completed.has(step.key) })}>{completed.has(step.key) ? <CheckCircle2 /> : <span />}{step.title}</button></li>)}</ol></section><div className="customer-actions"><a href="/tools"><ExternalLink size={16} /> 활동 도구와 시작 자료 보기</a><a href="/apply"><RefreshCw size={16} /> 상담 내용 다시 문의하기</a></div></div><SiteFooter /></main>;
}
