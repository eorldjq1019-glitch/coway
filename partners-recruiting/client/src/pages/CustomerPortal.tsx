import { useMemo } from "react";
import { CheckCircle2, Circle, Clock3, ExternalLink, MessageCircle, RefreshCw } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { customerJourneySteps, getAssigneeGuide, getCustomerJourney, type CustomerLeadStatus } from "@/lib/customerJourney";
import { ExperienceState } from "@/components/ExperienceState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { SiteFooter } from "@/components/SiteFooter";

const checklistSteps = [{ key: "profile", title: "파트너스 활동 기본 정보 확인" }, { key: "education", title: "필수 온라인 교육 수강" }, { key: "app", title: "파트너스 전용 앱 설치" }, { key: "first-share", title: "첫 추천 링크 공유" }];

export default function CustomerPortal() {
  const token = useMemo(() => new URLSearchParams(window.location.search).get("token") ?? "", []);
  const portal = trpc.public.customerPortal.useQuery({ token }, { enabled: Boolean(token) });
  const utils = trpc.useUtils();
  const toggle = trpc.public.onboardingToggle.useMutation({ onSuccess: () => utils.public.customerPortal.invalidate({ token }) });
  if (!token) return <main className="customer-page"><div className="customer-card customer-empty-card"><MessageCircle size={28} /><h1>확인 링크가 필요합니다.</h1><p>상담 신청 완료 후 받은 고객 확인 링크로 다시 접속해 주세요.</p><a href="/apply">상담 신청하기</a></div></main>;
  if (portal.isLoading) return <main className="customer-page"><div className="customer-card customer-empty-card customer-skeleton"><LoadingSkeleton lines={5} /></div></main>;
  if (portal.isError) return <main className="customer-page"><div className="customer-card"><ExperienceState kind="error" title="신청 정보를 불러오지 못했어요." description="네트워크 상태를 확인한 뒤 다시 시도해 주세요." actionLabel="다시 시도" onAction={() => portal.refetch()} /></div></main>;
  if (!portal.data) return <main className="customer-page"><div className="customer-card customer-empty-card" role="alert"><MessageCircle size={28} /><h1>유효하지 않은 확인 링크입니다.</h1><p>링크가 만료되었거나 신청 정보를 찾을 수 없습니다. 새 상담이 필요하면 아래에서 다시 신청해 주세요.</p><a href="/apply">새 상담 신청하기</a></div></main>;
  const completed = new Set(portal.data.progress.filter((item) => item.completedAt).map((item) => item.taskKey)); const lead = portal.data.lead; const journey = getCustomerJourney(lead.status as CustomerLeadStatus); const assigneeGuide = getAssigneeGuide(lead.assigneeName); const followUpLabel = lead.nextFollowUpAt ? new Date(lead.nextFollowUpAt).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" }) : null;
  return <main className="customer-page"><div className="customer-card customer-dashboard"><header><p>COWAY PARTNERS</p><h1>상담 신청 현황</h1><span>신청 이후의 다음 단계를 이곳에서 확인해 보세요.</span></header><section className="customer-status"><span><MessageCircle size={18} /></span><div><small>현재 상태</small><strong>{journey.label}</strong><p>희망 시간: {lead.preferredTimeSlot ?? lead.preferredTime} · {lead.preferredContactMethod}</p></div></section><section className="customer-action-highlight"><div><small>지금 확인할 내용</small><strong>{journey.nextAction}</strong><p>{followUpLabel ? `다음 안내 예정: ${followUpLabel}` : journey.detail}</p><p className="customer-assignee-guide">{assigneeGuide}</p></div>{followUpLabel ? <Clock3 size={20} /> : <CheckCircle2 size={20} />}</section><section className="customer-journey" aria-label="상담 신청 진행 단계"><div><h2>신청 진행 단계</h2><span>{journey.index + 1}/{customerJourneySteps.length}</span></div><ol>{customerJourneySteps.map((step, index) => <li className={index < journey.index ? "completed" : index === journey.index ? "current" : ""} key={step.title}>{index < journey.index ? <CheckCircle2 size={18} /> : <Circle size={18} />}<span><strong>{step.title}</strong><small>{step.description}</small></span></li>)}</ol></section><section className="customer-progress"><div><h2>활동 시작 체크리스트</h2><span>{completed.size}/{checklistSteps.length} 완료</span></div><ol>{checklistSteps.map((step) => <li key={step.key}><button type="button" aria-pressed={completed.has(step.key)} disabled={toggle.isPending} onClick={() => toggle.mutate({ token, taskKey: step.key, completed: !completed.has(step.key) })}>{completed.has(step.key) ? <CheckCircle2 /> : <span />}{step.title}</button></li>)}</ol></section><div className="customer-actions"><a href="/tools"><ExternalLink size={16} /> 활동 도구와 교육 자료 보기</a><a href="/apply"><RefreshCw size={16} /> 상담 내용 다시 문의하기</a></div></div><SiteFooter /></main>;
}
