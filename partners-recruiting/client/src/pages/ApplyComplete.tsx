import React from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { getCompletionGuide, getCompletionTimeLabel } from "@/lib/consultationCompletion";
import { getAssigneeGuide } from "@/lib/customerJourney";
import { ExperienceState } from "@/components/ExperienceState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { OPERATING_NOTICE } from "@shared/operatingHours";
import "@/styles/landing.css";
import "@/styles/landing-complete.css";

export default function ApplyComplete() {
  const [, setLocation] = useLocation();
  const config = trpc.public.config.useQuery();
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  const state = params.get("state");
  const isExisting = state === "existing";

  const completion = trpc.public.completion.useQuery(
    { token: token || "00000000-0000-0000-0000-000000000000" },
    { enabled: Boolean(token) && !isExisting }
  );
  const guide = getCompletionGuide(completion.data?.preferredContactMethod ?? null);
  const timeLabel = getCompletionTimeLabel(completion.data?.preferredTimeSlot || completion.data?.preferredTime || null);
  const assigneeGuide = getAssigneeGuide(completion.data?.assigneeName);
  const invalid = Boolean(token) && !completion.isLoading && !completion.isError && !completion.data;

  const isKakaoEnabled = (() => {
    const methods = config.data?.applyContactMethods as readonly string[] | undefined;
    if (!Array.isArray(methods) || methods.length === 0) return true;
    return methods.includes("카카오톡");
  })();

  const content = isExisting ? (
    <>
      <span className="dm__ico is-warn" aria-hidden="true">!</span>
      <h1>이미 접수된 신청입니다.</h1>
      <p>담당자가 확인 후 연락드립니다.</p>
      <div className="lp-complete-btns">
        <button type="button" className="btn btn--primary" onClick={() => setLocation("/")}>
          소개 페이지로 돌아가기
        </button>
      </div>
    </>
  ) : !token || invalid ? (
    <>
      <span className="dm__ico is-warn" aria-hidden="true">!</span>
      <h1>접수 내역을 확인할 수 없어요.</h1>
      <p>완료 화면에서 다시 확인하거나, 새 상담 신청을 남겨 주세요.</p>
      <div className="lp-complete-btns">
        <button type="button" className="btn btn--primary" onClick={() => setLocation("/apply")}>
          새 상담 신청하기
        </button>
        <button type="button" className="btn btn--line" onClick={() => setLocation("/")}>
          소개 페이지로 돌아가기
        </button>
      </div>
    </>
  ) : completion.isLoading ? (
    <>
      <span className="dm__ico" aria-hidden="true">⋯</span>
      <h1>접수 내역을 확인하고 있어요.</h1>
      <p>보안 정보를 확인하는 동안 잠시만 기다려 주세요.</p>
      <LoadingSkeleton lines={4} className="mt-4" />
    </>
  ) : completion.isError ? (
    <ExperienceState
      kind="error"
      title="접수 정보를 불러오지 못했어요."
      description="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
      actionLabel="다시 시도"
      onAction={() => completion.refetch()}
    />
  ) : (
    <>
      <span className="dm__ico" aria-hidden="true">✓</span>
      <h1>상담 신청이 정상적으로 접수되었어요.</h1>
      <p>{assigneeGuide}</p>
      <dl>
        <dt>연락 방법</dt>
        <dd>{guide.method}</dd>
        <dt>희망 상담 시간</dt>
        <dd>{timeLabel}</dd>
        <dt>다음 단계</dt>
        <dd>{guide.nextStep}</dd>
      </dl>
      <p className="complete-sub-text">{guide.summary}</p>
      <p className="complete-sub-text">{guide.note}</p>
      <p className="complete-sub-text">{OPERATING_NOTICE}</p>
      <div className="lp-complete-btns">
        {guide.method === "카카오톡" && config.data?.kakaoChannelUrl && isKakaoEnabled ? (
          <a className="btn btn--line no-underline" href={config.data.kakaoChannelUrl} target="_blank" rel="noreferrer">
            카카오톡 채널 열기
          </a>
        ) : null}
        <button type="button" className="btn btn--primary" onClick={() => setLocation("/")}>
          소개 페이지로 돌아가기
        </button>
      </div>
    </>
  );

  return (
    <div className="lp lp-legal lp-complete min-h-screen flex flex-col">
      <header className="lp-header w-full border-b sticky top-0 z-30">
        <div className="max-w-[1080px] mx-auto px-4 h-16 flex items-center justify-between">
          <a href="/" className="inline-flex items-center gap-2 no-underline">
            <img
              src="/landing/logo.png"
              alt="장팀장렌탈"
              className="h-7 w-auto object-contain"
              onError={(e) => {
                (e.currentTarget as HTMLElement).style.display = "none";
              }}
            />
            <span className="font-extrabold text-base tracking-tight">
              장팀장렌탈
            </span>
          </a>
        </div>
      </header>

      <main className="lp-complete-card" aria-live="polite">
        {content}
      </main>
    </div>
  );
}
