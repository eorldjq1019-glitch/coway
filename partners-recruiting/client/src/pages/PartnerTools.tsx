import React, { useEffect, useMemo, useState } from "react";
import { BookOpen, CalendarDays, CheckCircle2, ChevronRight, ClipboardCheck, Coins, MapPin, PackageSearch, Sparkles } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { SiteFooter } from "@/components/SiteFooter";

type Locale = "ko" | "en";
type ContentType = "education" | "resource" | "notice" | "event" | "region" | "product" | "comparison";

const toolCopy = {
  ko: {
    eyebrow: "PARTNER STARTER KIT", title: <>내 방식으로 준비하는<br /><em>공식대리점 활동 도구</em></>, description: "시작 전 확인부터 교육 자료, 일정과 제품 정보까지 한 번에 확인하세요.", language: "EN", skip: "본문으로 바로가기",
    assessmentTitle: "활동 자격 자가진단", assessmentDescription: "네 가지 질문으로 현재 준비 상태를 점검해 보세요.", questions: ["일주일에 최소 1~2시간 정도를 활동에 활용할 수 있나요?", "주변 지인에게 필요한 제품 정보를 소개할 의향이 있나요?", "간단한 온라인 교육과 앱 사용을 완료할 수 있나요?", "부수입 또는 생활비 절감이라는 활동 목표가 있나요?"],
    assessmentMessages: ["부담 없이 상담에서 궁금한 점부터 확인해 보세요.", "상담을 통해 활동 방식과 교육 과정을 확인해 보세요.", "바로 상담을 신청하고 활동 안내를 받아보세요."], apply: "상담 신청하기", calculatorTitle: "예상 활동 수익 계산기", calculatorDescription: "목표 활동 횟수와 참고 단가를 입력해 보세요.", shareGoal: "월 목표 활동 횟수", referenceReward: "건당 참고 금액", count: "건", won: "원", monthlyEstimate: "월 참고 예상액", disclaimer: "실제 수익은 계약·상품·프로모션·활동 조건에 따라 달라질 수 있는 참고 계산입니다.",
    onboardingTitle: "활동 시작 체크리스트", onboardingDescription: "첫 활동 전 필요한 과정을 체크해 보세요.", steps: ["기본 활동 정보 확인", "필수 온라인 교육 수강", "공식대리점 전용 앱 설치", "첫 추천 링크 공유"], onboardingLink: "나에게 맞는 시작 안내 받기", loading: "정보를 불러오고 있어요.", empty: "운영자가 콘텐츠를 준비하고 있어요. 새로운 자료가 등록되면 이곳에서 바로 확인할 수 있습니다.", open: "열기",
    sections: [{ type: "education" as const, title: "교육 콘텐츠 허브", description: "필수 교육과 활동 팁을 단계별로 확인하세요." }, { type: "resource" as const, title: "자료 다운로드 센터", description: "상품 소개와 활동 자료를 한곳에서 확인하세요." }, { type: "notice" as const, title: "공지사항", description: "프로모션, 정책, 새로운 운영 소식을 확인하세요." }, { type: "event" as const, title: "교육·설명회 일정", description: "참여 가능한 교육과 설명회 일정을 확인하세요." }, { type: "region" as const, title: "지역별 안내", description: "지역별 상담 및 교육 정보를 찾아보세요." }, { type: "product" as const, title: "제품 카테고리", description: "관심 제품군을 살펴보고 상담에 활용하세요." }, { type: "comparison" as const, title: "상품 비교 도우미", description: "사용 목적과 환경에 맞는 제품 정보를 비교하세요." }],
  },
  en: {
    eyebrow: "PARTNER STARTER KIT", title: <>Prepare for your own<br /><em>partner activity journey</em></>, description: "Check readiness, learning materials, schedules, and product information in one place.", language: "한국어", skip: "Skip to main content",
    assessmentTitle: "Partner readiness check", assessmentDescription: "Use four questions to review your current readiness.", questions: ["Can you set aside at least one to two hours a week for activities?", "Would you be willing to share relevant product information with people you know?", "Can you complete basic online training and app setup?", "Do you have a goal such as supplementary income or reducing household expenses?"],
    assessmentMessages: ["Start with questions in a consultation whenever you are ready.", "Use a consultation to learn about the activity model and training path.", "You are ready to request a consultation and receive a personalized guide."], apply: "Request a consultation", calculatorTitle: "Activity income estimator", calculatorDescription: "Adjust your monthly goal and reference amount.", shareGoal: "Monthly activity goal", referenceReward: "Reference amount per activity", count: " activities", won: " KRW", monthlyEstimate: "Monthly reference estimate", disclaimer: "This is a reference estimate only. Actual income can vary by contract, product, promotion, and activity conditions.",
    onboardingTitle: "Getting started checklist", onboardingDescription: "Check off the key steps for your first activity.", steps: ["Review core activity information", "Complete required online training", "Install the partner app", "Share your first referral link"], onboardingLink: "Get a personalized starting guide", loading: "Loading information…", empty: "The operator is preparing content. New materials will appear here when published.", open: "Open",
    sections: [{ type: "education" as const, title: "Learning hub", description: "Explore required learning and activity tips." }, { type: "resource" as const, title: "Resource downloads", description: "Find product and activity materials in one place." }, { type: "notice" as const, title: "Notices", description: "See promotions, policy, and operations news." }, { type: "event" as const, title: "Events & training", description: "Find available learning and event sessions." }, { type: "region" as const, title: "Regional guidance", description: "Browse guidance by region." }, { type: "product" as const, title: "Product categories", description: "Explore product categories for your customers." }, { type: "comparison" as const, title: "Product comparison", description: "Compare products by customer needs." }],
  },
};

function ContentList({ type, icon: Icon, title, description, locale, loading, empty, open }: { type: ContentType; icon: typeof BookOpen; title: string; description: string; locale: Locale; loading: string; empty: string; open: string }) {
  const content = trpc.public.content.useQuery({ type, locale });
  const errorTitle = locale === "ko" ? "콘텐츠를 불러오지 못했어요." : "We could not load this content.";
  const errorDescription = locale === "ko" ? "네트워크 상태를 확인한 뒤 다시 시도해 주세요." : "Check your connection and try again.";

  const validItems = useMemo(() => {
    return (content.data || []).filter((item) => {
      const t = item.title?.trim();
      return Boolean(t && !/^\d+$/.test(t));
    });
  }, [content.data]);

  return (
    <section className="tool-content-card rounded-[24px] border border-[oklab(0_0_0/0.06)] bg-white text-[#08304c] p-6 shadow-[var(--shadow-subtle)]">
      <div className="tool-card-heading">
        <span className="text-[#08304c]"><Icon size={19} /></span>
        <div>
          <h2 className="text-[#08304c]">{title}</h2>
          <p>{description}</p>
        </div>
      </div>
      {content.isLoading ? (
        <div className="tool-content-skeleton"><LoadingSkeleton lines={3} /><span className="sr-only">{loading}</span></div>
      ) : content.isError ? (
        <ExperienceState kind="error" title={errorTitle} description={errorDescription} actionLabel={locale === "ko" ? "다시 시도" : "Try again"} onAction={() => content.refetch()} className="tool-state-card" />
      ) : validItems.length > 0 ? (
        <div className="tool-content-list">
          {validItems.map((item) => {
            const summary = item.summary && !/^\d+$/.test(item.summary.trim()) ? item.summary : item.body && !/^\d+$/.test(item.body.trim()) ? item.body : "";
            return (
              <article key={item.id} className="border-b border-[oklab(0_0_0/0.06)] last:border-b-0 py-3">
                <div>
                  <strong className="text-[#08304c]">{item.title}</strong>
                  {summary ? <p>{summary}</p> : null}
                  {item.region && <small><MapPin size={12} /> {item.region}</small>}
                </div>
                {item.resourceUrl ? <a href={item.resourceUrl} target="_blank" rel="noreferrer" className="text-[#08304c]">{open} <ChevronRight size={14} /></a> : null}
              </article>
            );
          })}
        </div>
      ) : (
        <p className="tool-empty">{empty}</p>
      )}
    </section>
  );
}

const icons: Record<ContentType, typeof BookOpen> = { education: BookOpen, resource: PackageSearch, notice: Sparkles, event: CalendarDays, region: MapPin, product: PackageSearch, comparison: PackageSearch };

export default function PartnerTools() {
  const [locale, setLocale] = useState<Locale>(() => new URLSearchParams(window.location.search).get("lang") === "en" ? "en" : "ko");
  const [answers, setAnswers] = useState<Record<number, boolean>>({});
  const [monthlyShares, setMonthlyShares] = useState(2);
  const configQuery = trpc.public.config.useQuery();
  const commission = configQuery.data?.commission;
  const rates = useMemo(() => (commission ? {
    perUnitKrw: commission.perUnitKrw,
    byCategory: commission.byCategory,
    withholdingRate: commission.withholdingRate ?? 0.033,
    asOf: commission.asOf,
  } : null), [commission]);
  const defaultReward = rates?.perUnitKrw ?? null;
  const asOf = rates?.asOf;
  const hasRate = Boolean(defaultReward != null && defaultReward > 0 && asOf);
  const [referenceReward, setReferenceReward] = useState<number | null>(null);
  const currentReward = referenceReward ?? defaultReward ?? 0;
  const minReward = defaultReward ? Math.max(5000, Math.round((defaultReward * 0.3) / 5000) * 5000) : 10000;
  const maxReward = defaultReward ? Math.round((defaultReward * 3) / 5000) * 5000 : 100000;
  const copy = toolCopy[locale];
  const [steps, setSteps] = useState<boolean[]>(copy.steps.map(() => false));
  const score = useMemo(() => Object.values(answers).filter(Boolean).length, [answers]);
  const estimate = monthlyShares * currentReward;

  useEffect(() => { document.documentElement.lang = locale; return () => { document.documentElement.lang = "ko"; }; }, [locale]);
  useEffect(() => { setSteps(toolCopy[locale].steps.map(() => false)); setAnswers({}); }, [locale]);

  const assessmentMessage = score === 4 ? copy.assessmentMessages[2] : score >= 2 ? copy.assessmentMessages[1] : copy.assessmentMessages[0];
  return (
    <main className="tools-page bg-white text-[#08304c] pb-24">
      <a className="skip-link" href="#tools-main">{copy.skip}</a>
      <header className="tools-hero border-b border-[oklab(0_0_0/0.06)]">
        <div className="flex items-center justify-between max-w-[900px] mx-auto mb-4">
          <a href="/" className="tools-brand text-[#08304c]">coway <span>공식대리점</span></a>
          <button type="button" className="locale-toggle" onClick={() => setLocale((current) => current === "ko" ? "en" : "ko")} aria-label={locale === "ko" ? "Switch to English" : "한국어로 전환"}>{copy.language}</button>
        </div>
        <p className="text-xs font-bold text-[#797979]">{copy.eyebrow}</p>
        <h1 className="text-2xl font-bold text-[#08304c]">{copy.title}</h1>
        <span className="text-[#797979]">{copy.description}</span>
      </header>
      <div id="tools-main" className="tools-container">
        <section className="tool-grid tool-assessment rounded-[24px] border border-[oklab(0_0_0/0.06)] bg-white p-6 shadow-[var(--shadow-subtle)] text-[#08304c]">
          <div className="tool-card-heading"><span className="text-[#08304c]"><ClipboardCheck size={20} /></span><div><h2 className="text-[#08304c]">{copy.assessmentTitle}</h2><p>{copy.assessmentDescription}</p></div></div>
          <ul className="assessment-list flex flex-col gap-2" role="list">
            {copy.questions.map((question, index) => (
              <li key={question} className="assessment-item">
                <label className="flex items-start gap-2.5 cursor-pointer select-none text-xs text-[#08304c] font-medium leading-snug">
                  <input
                    type="checkbox"
                    checked={Boolean(answers[index])}
                    onChange={(event) => setAnswers((current) => ({ ...current, [index]: event.target.checked }))}
                    className="w-4 h-4 rounded border-gray-300 text-[#08304c] focus:ring-[#08304c] shrink-0 mt-0.5"
                  />
                  <span>{question}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="assessment-result"><strong className="text-[#08304c]">{locale === "ko" ? `점수 ${score}/4` : `Score ${score}/4`}</strong><p>{assessmentMessage}</p><a href="/apply" className="rainbow-outline inline-flex items-center gap-1 px-4 py-2 text-xs font-bold text-[#08304c]">{copy.apply} <ChevronRight size={15} /></a></div>
        </section>
        {!hasRate ? (
          <section className="tool-grid tool-calculator rounded-[24px] border border-[oklab(0_0_0/0.06)] bg-white p-6 shadow-[var(--shadow-subtle)] text-[#08304c] text-center">
            <div className="tool-card-heading justify-center"><span className="text-[#08304c]"><Coins size={20} /></span><div><h2 className="text-[#08304c]">{copy.calculatorTitle}</h2></div></div>
            <p className="text-sm text-[#797979] m-0">{locale === "ko" ? "수수료 단가 설정 후 상세 수익 계산기를 이용하실 수 있습니다." : "The income estimator will be available once reference rates are configured."}</p>
          </section>
        ) : (
          <section className="tool-grid tool-calculator rounded-[24px] border border-[oklab(0_0_0/0.06)] bg-white p-6 shadow-[var(--shadow-subtle)] text-[#08304c]">
            <div className="tool-card-heading"><span className="text-[#08304c]"><Coins size={20} /></span><div><h2 className="text-[#08304c]">{copy.calculatorTitle}</h2><p>{copy.calculatorDescription}</p></div></div>
            <label className="tool-range text-[#08304c]">{copy.shareGoal} <strong className="text-[#08304c]">{monthlyShares}{copy.count}</strong><input type="range" min="1" max="20" value={monthlyShares} onChange={(event) => setMonthlyShares(Number(event.target.value))} /></label>
            <label className="tool-range text-[#08304c]">{copy.referenceReward} <strong className="text-[#08304c]">{currentReward.toLocaleString()}{copy.won}</strong><input type="range" min={minReward} max={maxReward} step={5000} value={currentReward} onChange={(event) => setReferenceReward(Number(event.target.value))} /></label>
            <div className="calculator-total text-[#08304c]"><span>{copy.monthlyEstimate}</span><div className="flex flex-col items-end"><strong className="text-[#08304c]">{estimate.toLocaleString()}{copy.won}</strong>{asOf && <span className="text-[11px] text-[#797979]">기준: {asOf}</span>}</div></div>
            <small className="text-[#797979]">{copy.disclaimer}{asOf ? ` (기준: ${asOf})` : ""}</small>
          </section>
        )}
        <section className="tool-grid tool-onboarding rounded-[24px] border border-[oklab(0_0_0/0.06)] bg-white p-6 shadow-[var(--shadow-subtle)] text-[#08304c]">
          <div className="tool-card-heading"><span className="text-[#08304c]"><CheckCircle2 size={20} /></span><div><h2 className="text-[#08304c]">{copy.onboardingTitle}</h2><p>{copy.onboardingDescription}</p></div></div>
          <ol>{copy.steps.map((step, index) => <li key={step}><button type="button" aria-pressed={steps[index]} onClick={() => setSteps((current) => current.map((value, stepIndex) => stepIndex === index ? !value : value))}>{steps[index] ? <CheckCircle2 size={19} /> : <span>{index + 1}</span>} {step}</button></li>)}</ol>
          <a href="/apply" className="text-[#08304c] font-semibold">{copy.onboardingLink} <ChevronRight size={15} /></a>
        </section>
        {copy.sections.map((section) => <ContentList key={section.type} type={section.type} icon={icons[section.type]} title={section.title} description={section.description} locale={locale} loading={copy.loading} empty={copy.empty} open={copy.open} />)}
      </div>
      <SiteFooter />
    </main>
  );
}
