import React, { useEffect, useMemo, useState, useCallback } from "react";
import { ChevronDown, ChevronRight, MessageCircle, Search, X, UserCheck, BookOpen, TrendingUp, Share2 } from "lucide-react";
import { usePageEntrance, useTabPageTransition } from "@/components/PageTransition";
import { HeroScrollSequence } from "@/components/HeroScrollSequence";
import { SiteFooter } from "@/components/SiteFooter";
import { IncomeSimulator } from "@/components/IncomeSimulator";
import { CommissionTable } from "@/components/CommissionTable";
import { AssuranceBadges } from "@/components/AssuranceBadges";
import { TestimonialCards } from "@/components/TestimonialCards";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { fallbackFaqs, defaultFaqKeywords } from "@/data/faqFallback";
import { trpc } from "@/lib/trpc";
import { getAttribution, getVisitorId } from "@/lib/attribution";
import { share } from "@/lib/share";
import type { HeroProductCardItem } from "@/lib/randomProductImage";

const activityScenarios = [
  {
    cls: "card-a",
    pre: "평소 제품을 추천하는 일이 많다면",
    title: "필요한 정보를 더 쉽게 전달할 수 있어요.",
    story: "관심 있는 지인에게 제품 정보를 공유하고, 궁금한 내용은 상담 전담자와 함께 확인할 수 있습니다.",
    tag: "제품 정보 공유",
    image: "/manus-storage/coway-merit-income_db7096b6.jpg",
    alt: "제품 정보를 공유하며 소통하는 모습",
  },
  {
    cls: "card-b",
    pre: "나만의 시간에 가볍게 시작하고 싶다면",
    title: "교육과 활동 도구를 순서대로 준비해 보세요.",
    story: "온라인 교육과 전용 도구를 통해 활동 방식과 기본 절차를 차근차근 익힐 수 있습니다.",
    tag: "교육·활동 도구",
    image: "/manus-storage/coway-merit-flexible-time_10ecbb24.jpg",
    alt: "원하는 시간에 자유롭게 활동하는 모습",
  },
  {
    cls: "card-c",
    pre: "상담 과정이 낯설게 느껴진다면",
    title: "운영팀의 안내에 따라 한 단계씩 진행해요.",
    story: "상담 신청부터 다음 준비 단계까지 현재 상태와 필요한 행동을 고객 포털에서 확인할 수 있습니다.",
    tag: "상태 확인·후속 안내",
    image: "/manus-storage/coway-merit-support_1adb263d.jpg",
    alt: "전담 매니저의 후속 지원을 받는 모습",
  },
];

export function resolveCareerScenarios(data: Array<{ pretext: string; title: string; story: string; tag: string; imageUrl: string; alt: string }> | undefined) {
  if (!data || data.length === 0) return activityScenarios;
  const classes = ["card-a", "card-b", "card-c"];
  return data.map((item, index) => ({
    cls: classes[index % 3] ?? "card-a",
    pre: item.pretext,
    title: item.title,
    story: item.story,
    tag: item.tag,
    image: item.imageUrl,
    alt: item.alt,
  }));
}

export default function Home() {
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [faqQuery, setFaqQuery] = useState("");
  const [faqCategory, setFaqCategory] = useState("전체");
  const [simulatedAmount, setSimulatedAmount] = useState<number | undefined>(undefined);
  const [heroItems, setHeroItems] = useState<HeroProductCardItem[]>([]);
  const [sequenceDone, setSequenceDone] = useState(false);
  const [amountSource, setAmountSource] = useState<"scenario" | "simulator">("scenario");

  const handleItemsPicked = useCallback((items: HeroProductCardItem[]) => {
    setHeroItems(items);
  }, []);

  const isEntering = usePageEntrance();
  const { isLeaving } = useTabPageTransition();
  const attribution = useMemo(() => getAttribution(), []);
  const visitorId = useMemo(() => getVisitorId(), []);
  const { mutate: track } = trpc.public.track.useMutation();
  const config = trpc.public.config.useQuery();
  const customerSiteUrl = ((config.data as any)?.customerSiteUrl || import.meta.env.VITE_CUSTOMER_SITE_URL || "").replace(/\/$/, "");
  const careerCardsQuery = trpc.public.careerCards.useQuery();
  const faqsQuery = trpc.public.content.useQuery({ type: "faq" });
  const heroSlidesQuery = trpc.public.heroSlides.useQuery();

  const scenarios = useMemo(() => resolveCareerScenarios(careerCardsQuery.data), [careerCardsQuery.data]);

  const faqs = useMemo(() => {
    if (faqsQuery.data && faqsQuery.data.length > 0) {
      return faqsQuery.data.map((item) => ({
        id: String(item.id),
        category: item.category || "지원",
        question: item.question || item.title,
        answer: item.answer || item.body || item.summary || "",
      }));
    }
    return fallbackFaqs;
  }, [faqsQuery.data]);

  const faqCategories = useMemo(() => {
    const cats = new Set<string>(["전체"]);
    for (const f of faqs) {
      if (f.category) cats.add(f.category);
    }
    return Array.from(cats);
  }, [faqs]);

  useEffect(() => {
    track({ eventType: "page_view", path: "/", visitorId, ...attribution });
  }, [attribution, track, visitorId]);

  const normalizedFaqQuery = faqQuery.trim().toLowerCase();
  const filteredFaqs = faqs.filter(
    ({ category, question, answer }) =>
      (faqCategory === "전체" || category === faqCategory) &&
      `${question} ${answer}`.toLowerCase().includes(normalizedFaqQuery)
  );

  const evidenceNote = config.data?.recruitingClaims?.evidenceNote?.trim();
  const hasEvidence = Boolean(evidenceNote);
  const showEarnings = hasEvidence && Boolean(
    config.data?.heroTopEarning ||
    config.data?.heroAvgEarning ||
    config.data?.heroOfficeWorkerAvg
  );
  const isDegraded = Boolean(
    config.isError || careerCardsQuery.isError || faqsQuery.isError || heroSlidesQuery.isError
  );

  return (
    <div className={`page transition-page ${isEntering ? "page-entering" : ""} ${isLeaving ? "page-leaving" : ""}`}>
      {isDegraded && (
        <div role="status" className="py-2.5 px-4 bg-amber-500/10 border-b border-amber-500/30 text-center text-xs font-semibold text-amber-800 max-w-[1168px] mx-auto rounded-xl my-2">
          일부 정보를 불러오지 못했습니다. 기본 설정으로 표시 중입니다.
        </div>
      )}
      <main id="top">
        <ErrorBoundary>
          <HeroScrollSequence
            heroItems={heroItems}
            onItemsPicked={handleItemsPicked}
            onCtaClick={() => track({ eventType: "cta_click", path: "/", visitorId, ...attribution })}
            currentAmount={amountSource === "simulator" ? simulatedAmount : undefined}
            sequenceDone={sequenceDone}
            onSequenceDone={() => setSequenceDone(true)}
            onScenarioChange={() => setAmountSource("scenario")}
          />
        </ErrorBoundary>

        <div className="flex justify-center my-6 relative z-20">
          <button
            type="button"
            id="share-button"
            onClick={async () => {
              track({ eventType: "share_click", path: "/", visitorId, ...attribution });
              await share();
            }}
            className="share-button inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[oklab(0_0_0/0.1)] bg-white text-xs font-semibold text-[#08304c] hover:bg-black/5 transition-colors cursor-pointer shadow-[var(--shadow-subtle)]"
            aria-label="공유하기"
          >
            <Share2 size={13} />
            <span>공유하기</span>
          </button>
        </div>

        {showEarnings && (
          <div className="hero-earnings-banner py-2.5 px-4 bg-[#e8f1ff] text-center text-xs font-semibold text-[#08304c] max-w-[1168px] mx-auto rounded-xl my-2">
            {config.data?.heroTopEarning && <span className="mr-3">최고 {config.data.heroTopEarning}원</span>}
            {config.data?.heroAvgEarning && <span className="mr-3">월 평균 {config.data.heroAvgEarning}원</span>}
            {config.data?.heroOfficeWorkerAvg && <span>직장인 평균 {config.data.heroOfficeWorkerAvg}</span>}
            <span className="block text-xs text-[#08304c]/80 mt-1 font-medium">※ {evidenceNote}</span>
          </div>
        )}

        <ErrorBoundary>
          <section id="strength" className="py-14 px-4 max-w-[1168px] mx-auto" aria-label="활동 절차">
            <div className="text-center mb-8">
              <span className="inline-block px-3 py-1 rounded-full bg-[#e8f1ff] text-[#08304c] text-xs font-bold mb-2">
                활동 절차
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#08304c]">
                간편한 3단계 활동 절차
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-[24px] bg-white border border-[oklab(0_0_0/0.06)] p-6 shadow-[var(--shadow-subtle)] flex flex-col justify-between">
                <div className="w-10 h-10 rounded-full bg-[#e8f1ff] flex items-center justify-center text-[#08304c] mb-4">
                  <UserCheck size={20} strokeWidth={1.5} />
                </div>
                <div>
                  <span className="text-xs font-bold text-[#797979] block mb-1">01 상담신청</span>
                  <strong className="text-base font-bold text-[#08304c] block mb-2">전담 매니저 배정</strong>
                  <p className="text-xs sm:text-sm text-[#797979] leading-relaxed m-0">
                    담당자가 배정되어 교육안내부터 수수료 발생까지 도와줄 거예요!
                  </p>
                </div>
              </div>

              <div className="rounded-[24px] bg-white border border-[oklab(0_0_0/0.06)] p-6 shadow-[var(--shadow-subtle)] flex flex-col justify-between">
                <div className="w-10 h-10 rounded-full bg-[#e8f1ff] flex items-center justify-center text-[#08304c] mb-4">
                  <BookOpen size={20} strokeWidth={1.5} />
                </div>
                <div>
                  <span className="text-xs font-bold text-[#797979] block mb-1">02 온라인 강의</span>
                  <strong className="text-base font-bold text-[#08304c] block mb-2">20분 모바일 수강</strong>
                  <p className="text-xs sm:text-sm text-[#797979] leading-relaxed m-0">
                    휴대폰으로 20분만 수강하면 즉시 활동 가능해요.
                  </p>
                  <span className="text-[11px] text-[#797979] mt-2 block leading-snug">
                    ※ 이수 후 산업안전교육(120분), 정보보안교육(12분) 추가수강(법정필수교육)
                  </span>
                </div>
              </div>

              <div className="rounded-[24px] bg-white border border-[oklab(0_0_0/0.06)] p-6 shadow-[var(--shadow-subtle)] flex flex-col justify-between">
                <div className="w-10 h-10 rounded-full bg-[#e8f1ff] flex items-center justify-center text-[#08304c] mb-4">
                  <TrendingUp size={20} strokeWidth={1.5} />
                </div>
                <div>
                  <span className="text-xs font-bold text-[#797979] block mb-1">03 수익창출</span>
                  <strong className="text-base font-bold text-[#08304c] block mb-2">파트너스 앱 주문</strong>
                  <p className="text-xs sm:text-sm text-[#797979] leading-relaxed m-0">
                    파트너스 전용 앱으로 상담부터 주문입력까지 한번에 OK!
                  </p>
                </div>
              </div>
            </div>
          </section>
        </ErrorBoundary>

        <ErrorBoundary>
          <IncomeSimulator onNetChange={(net) => { setSimulatedAmount(net); setAmountSource("simulator"); }} />
        </ErrorBoundary>
        <ErrorBoundary>
          <CommissionTable />
        </ErrorBoundary>
        <ErrorBoundary>
          <AssuranceBadges onBadgeClick={(targetFaqId) => { setFaqCategory("전체"); setOpenFaq(targetFaqId); setTimeout(() => { document.getElementById(targetFaqId)?.scrollIntoView({ behavior: "smooth", block: "center" }); }, 50); }} />
        </ErrorBoundary>

        <ErrorBoundary>
          <section className="career-section py-14 px-4 max-w-[1168px] mx-auto">
            <div className="text-center mb-8">
              <span className="inline-block px-3 py-1 rounded-full bg-[#e8f1ff] text-[#08304c] text-xs font-bold mb-2">
                시작 가이드
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#08304c]">
                내게 맞는 활동 시작 방식
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6" aria-label="코웨이 파트너스 활동 시나리오">
              {scenarios.map((scenario, index) => (
                <article key={`${scenario.tag}-${index}`} className="rounded-[24px] bg-white border border-[oklab(0_0_0/0.06)] overflow-hidden shadow-[var(--shadow-subtle)] flex flex-col">
                  <div className="w-full aspect-[4/3] overflow-hidden bg-[#e8f1ff]">
                    <img
                      src={scenario.image}
                      alt={scenario.alt}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <span className="text-xs text-[#797979] block mb-1">{scenario.pre}</span>
                      <h3 className="text-base font-bold text-[#08304c] mb-2">{scenario.title}</h3>
                      <p className="text-xs sm:text-sm text-[#797979] leading-relaxed mb-4">{scenario.story}</p>
                    </div>
                    <div className="pt-3 border-t border-[oklab(0_0_0/0.06)]">
                      <span className="inline-block px-2.5 py-1 rounded-full bg-[#e8f1ff] text-[#08304c] text-[11px] font-semibold">
                        {scenario.tag}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </ErrorBoundary>

        <ErrorBoundary>
          <TestimonialCards />
        </ErrorBoundary>

        <ErrorBoundary>
          <section className="faq-section py-14 px-4 max-w-[1168px] mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#08304c]">
              자주 묻는 질문
            </h2>
          </div>

          <div className="faq-categories flex flex-wrap gap-2 justify-center mb-4" role="tablist" aria-label="FAQ 카테고리">
            {faqCategories.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={faqCategory === category}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  faqCategory === category ? "bg-[#e8f1ff] text-[#08304c] font-bold" : "text-[#797979] hover:text-[#08304c]"
                }`}
                onClick={() => { setFaqCategory(category); setOpenFaq(null); }}
              >
                {category}
              </button>
            ))}
          </div>

          <div className="faq-keywords flex flex-wrap gap-2 justify-center mb-6" aria-label="추천 검색어">
            {defaultFaqKeywords.map((keyword) => (
              <button
                type="button"
                key={keyword}
                onClick={() => { setFaqQuery(keyword); setOpenFaq(null); }}
                className="text-xs text-[#797979] hover:text-[#08304c] bg-white border border-[oklab(0_0_0/0.08)] px-2.5 py-1 rounded-full cursor-pointer"
              >
                #{keyword}
              </button>
            ))}
          </div>

          <div className="max-w-[640px] mx-auto mb-6 relative">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#797979]" aria-hidden="true" />
            <input
              value={faqQuery}
              onChange={(event) => { setFaqQuery(event.target.value); setOpenFaq(null); }}
              placeholder="궁금한 내용을 검색해 보세요"
              aria-label="자주 묻는 질문 검색"
              className="w-full pl-10 pr-10 py-3 rounded-[16px] border border-[oklab(0_0_0/0.08)] bg-white text-sm text-[#08304c] outline-none focus:border-[#08304c]"
            />
            {faqQuery && (
              <button
                type="button"
                onClick={() => { setFaqQuery(""); setOpenFaq(null); }}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#797979]"
                aria-label="검색어 지우기"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="max-w-[800px] mx-auto space-y-3">
            {filteredFaqs.map(({ id, question, answer }) => {
              const isOpen = openFaq === id;
              return (
                <div key={id} id={id} className="rounded-[20px] bg-white border border-[oklab(0_0_0/0.06)] overflow-hidden shadow-[var(--shadow-subtle)]">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : id)}
                    className="w-full p-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                    aria-expanded={isOpen}
                    aria-controls={`faq-answer-${id}`}
                  >
                    <span className="font-bold text-sm sm:text-base text-[#08304c]">Q. {question}</span>
                    <ChevronDown size={18} className={`text-[#797979] transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <div id={`faq-answer-${id}`} className="px-5 pb-5 text-xs sm:text-sm text-[#797979] leading-relaxed border-t border-[oklab(0_0_0/0.04)] pt-4">
                      {answer}
                    </div>
                  )}
                </div>
              );
            })}
            {filteredFaqs.length === 0 && (
              <div className="text-center py-8 text-[#797979] text-sm">
                <p>검색 결과가 없어요.</p>
                <span>다른 키워드로 다시 검색해 보세요.</span>
              </div>
            )}
          </div>
        </section>
        </ErrorBoundary>

        <section className="py-12 px-4 max-w-[800px] mx-auto text-center">
          <span className="text-xs font-bold text-[#797979] block mb-2">상담 채널 안내</span>
          <h2 className="text-2xl font-bold text-[#08304c] mb-3">더 빠른 상담이 필요하다면</h2>
          <p className="text-xs sm:text-sm text-[#797979] mb-6">카카오 채널을 통해 간편하게 문의하실 수 있어요.</p>
          {config.data?.kakaoChannelUrl ? (
            <a
              onClick={() => track({ eventType: "kakao_click", path: "/", visitorId, ...attribution })}
              href={config.data.kakaoChannelUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full border-2 border-[#08304c] text-[#08304c] bg-transparent font-bold text-sm hover:bg-[#e8f1ff]/50 transition-colors"
            >
              <MessageCircle size={17} /> 카카오 상담하기
            </a>
          ) : (
            <p className="text-xs text-[#797979]">카카오 상담 채널은 곧 연결됩니다.</p>
          )}
          <div className="mt-6">
            <a href="/tools" className="text-xs font-semibold text-[#08304c] hover:opacity-75 inline-flex items-center gap-1">
              활동 도구·교육 자료 둘러보기 <ChevronRight size={15} />
            </a>
          </div>
        </section>

        <section className="py-14 px-4 bg-white border-t border-[oklab(0_0_0/0.06)] text-center">
          <div className="max-w-[600px] mx-auto">
            <h2 className="text-xl sm:text-2xl font-bold text-[#08304c] mb-4 leading-snug">
              우리 집에 필요한 코웨이 제품을 더 알고 싶다면?
            </h2>
            {customerSiteUrl ? (
              <a
                href={customerSiteUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full border border-[#08304c] text-[#08304c] font-bold text-xs sm:text-sm hover:opacity-80 transition-opacity"
              >
                홈페이지 방문하기 <ChevronRight size={14} />
              </a>
            ) : null}
          </div>
        </section>
      </main>

      <ErrorBoundary>
        <SiteFooter />
      </ErrorBoundary>
    </div>
  );
}
