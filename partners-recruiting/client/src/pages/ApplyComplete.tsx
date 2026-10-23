import React from "react";
import { CheckCircle2, Clock3, Home, MessageCircle, MessageSquareText, PhoneCall } from "lucide-react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { getCompletionGuide, getCompletionTimeLabel } from "@/lib/consultationCompletion";
import { getAssigneeGuide } from "@/lib/customerJourney";
import { ExperienceState } from "@/components/ExperienceState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { OPERATING_NOTICE } from "@shared/operatingHours";

export default function ApplyComplete() {
  const [, setLocation] = useLocation();
  const config = trpc.public.config.useQuery();
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  const customerToken = params.get("customer");
  const state = params.get("state");
  const isExisting = state === "existing";

  const completion = trpc.public.completion.useQuery(
    { token: token || "00000000-0000-0000-0000-000000000000" },
    { enabled: Boolean(token) && !isExisting }
  );
  const guide = getCompletionGuide(completion.data?.preferredContactMethod ?? null);
  const timeLabel = getCompletionTimeLabel(completion.data?.preferredTimeSlot || completion.data?.preferredTime || null);
  const assigneeGuide = getAssigneeGuide(completion.data?.assigneeName);
  const MethodIcon = guide.method === "전화" ? PhoneCall : guide.method === "문자 메시지" ? MessageSquareText : MessageCircle;
  const invalid = Boolean(token) && !completion.isLoading && !completion.isError && !completion.data;

  const content = isExisting ? (
    <>
      <h1>이미 접수된 신청입니다.</h1>
      <p>담당자가 확인 후 연락드립니다.</p>
    </>
  ) : !token || invalid ? (
    <>
      <h1>접수 내역을<br /><strong>확인할 수 없어요.</strong></h1>
      <p>완료 화면에서 다시 확인하거나, 새 상담 신청을 남겨 주세요.</p>
      <button type="button" className="customer-portal-link" onClick={() => setLocation("/apply")}>새 상담 신청하기</button>
    </>
  ) : completion.isLoading ? (
    <>
      <h1>접수 내역을<br /><strong>확인하고 있어요.</strong></h1>
      <p>보안 정보를 확인하는 동안 잠시만 기다려 주세요.</p>
      <LoadingSkeleton lines={4} className="complete-skeleton" />
    </>
  ) : completion.isError ? (
    <ExperienceState kind="error" title="접수 정보를 불러오지 못했어요." description="네트워크 상태를 확인한 뒤 다시 시도해 주세요." actionLabel="다시 시도" onAction={() => completion.refetch()} />
  ) : (
    <>
      <h1>상담 신청이<br /><strong>정상적으로 접수</strong>되었어요.</h1>
      <p className="completion-assurance">{assigneeGuide}</p>
      <div className="completion-guide">
        <span className="completion-method-icon"><MethodIcon size={21} /></span>
        <div><strong>{guide.title}</strong><p>{guide.summary}</p></div>
      </div>
      <div className="completion-steps">
        <div><Clock3 size={17} /><span><small>희망 상담 시간</small><strong>{timeLabel}</strong></span></div>
        <div><CheckCircle2 size={17} /><span><small>다음 단계</small><strong>{guide.nextStep}</strong></span></div>
      </div>
      <p className="completion-note">{guide.note}</p>
      <p className="completion-note completion-operating-notice">{OPERATING_NOTICE}</p>
      {guide.method === "카카오톡" && config.data?.kakaoChannelUrl ? (
        <a className="kakao-complete" href={config.data.kakaoChannelUrl} target="_blank" rel="noreferrer">
          <MessageCircle size={18} /> 카카오톡 채널 열기
        </a>
      ) : null}
      {customerToken ? (
        <button type="button" className="customer-portal-link" onClick={() => setLocation(`/customer?token=${customerToken}`)}>
          신청 상태·활동 체크리스트 확인하기
        </button>
      ) : null}
    </>
  );

  return (
    <div className={`apply-page complete-page completion-${guide.method.replace(" ", "-")}`}>
      <main className="complete-main" aria-live="polite">
        <span className="complete-icon"><CheckCircle2 size={42} /></span>
        <span className="inline-block px-3 py-1 rounded-full bg-muted text-foreground text-xs font-bold my-3">접수 완료</span>
        <p className="apply-eyebrow">상담 접수 완료</p>
        {content}
        <button type="button" className="apply-home text-sm font-semibold text-foreground hover:opacity-75 bg-transparent border-0 cursor-pointer mt-6 inline-flex items-center gap-1.5" onClick={() => setLocation("/")}>
          <Home size={17} /> 소개 페이지로 돌아가기
        </button>
      </main>
    </div>
  );
}
