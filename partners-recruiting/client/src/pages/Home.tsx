import React, { useEffect, useMemo, useState, useCallback } from "react";
import { usePageEntrance, useTabPageTransition } from "@/components/PageTransition";
import { HeroScrollSequence } from "@/components/HeroScrollSequence";
import { SiteFooter } from "@/components/SiteFooter";
import { IncomeSimulator } from "@/components/IncomeSimulator";
import { ProductLifeStrip } from "@/components/ProductLifeStrip";
import { AssuranceBadges } from "@/components/AssuranceBadges";
import { TestimonialCards } from "@/components/TestimonialCards";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ProcessSteps } from "@/components/home/ProcessSteps";
import { CareerScenarios } from "@/components/home/CareerScenarios";
import { FaqSection } from "@/components/home/FaqSection";
import { KakaoChannelSection, CustomerSiteSection } from "@/components/home/ContactSections";
import { resolveCareerScenarios } from "@/data/careerScenarios";
import { useFaqFilter } from "@/hooks/useFaqFilter";
import { trpc } from "@/lib/trpc";
import { track as trackEvent } from "@/lib/track";
import { gaCtaClick } from "@/lib/ga4";
import { getAttribution, getVisitorId } from "@/lib/attribution";
import { share } from "@/lib/share";
import type { HeroProductCardItem } from "@/lib/randomProductImage";

export default function Home() {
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
  const faq = useFaqFilter(faqsQuery.data);

  useEffect(() => {
    track({ eventType: "page_view", path: "/", visitorId, ...attribution });
    trackEvent("page_view", "/");
  }, [attribution, track, visitorId]);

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
        <div role="status" className="py-2.5 px-4 bg-muted border border-border text-center text-xs font-semibold text-foreground max-w-[1168px] mx-auto rounded-xl my-2">
          일부 정보를 불러오지 못했습니다. 기본 설정으로 표시 중입니다.
        </div>
      )}
      <main id="top">
        <ErrorBoundary>
          <HeroScrollSequence
            heroItems={heroItems}
            onItemsPicked={handleItemsPicked}
            onCtaClick={() => {
              track({ eventType: "cta_click", path: "/", visitorId, ...attribution });
              gaCtaClick("hero");
            }}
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
            className="share-button inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-border bg-background text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer shadow-[var(--shadow-subtle)]"
            aria-label="공유하기"
          >
            <span>공유하기</span>
          </button>
        </div>

        {showEarnings && (
          <div className="hero-earnings-banner py-2.5 px-4 bg-muted border border-border text-center text-xs font-semibold text-foreground max-w-[1168px] mx-auto rounded-xl my-2">
            {config.data?.heroTopEarning && <span className="mr-3">최고 {config.data.heroTopEarning}원</span>}
            {config.data?.heroAvgEarning && <span className="mr-3">월 평균 {config.data.heroAvgEarning}원</span>}
            {config.data?.heroOfficeWorkerAvg && <span>직장인 평균 {config.data.heroOfficeWorkerAvg}</span>}
            <span className="block text-xs text-muted-foreground mt-1 font-medium">※ {evidenceNote}</span>
          </div>
        )}

        <ErrorBoundary>
          <ProcessSteps />
        </ErrorBoundary>

        <ErrorBoundary>
          <IncomeSimulator onNetChange={(net) => { setSimulatedAmount(net); setAmountSource("simulator"); }} />
        </ErrorBoundary>
        <ErrorBoundary>
          <ProductLifeStrip />
        </ErrorBoundary>
        <ErrorBoundary>
          <AssuranceBadges onBadgeClick={(targetFaqId) => { faq.setFaqCategory("전체"); faq.setOpenFaq(targetFaqId); setTimeout(() => { document.getElementById(targetFaqId)?.scrollIntoView({ behavior: "smooth", block: "center" }); }, 50); }} />
        </ErrorBoundary>

        <ErrorBoundary>
          <CareerScenarios scenarios={scenarios} />
        </ErrorBoundary>

        <ErrorBoundary>
          <TestimonialCards />
        </ErrorBoundary>

        <ErrorBoundary>
          <FaqSection faq={faq} />
        </ErrorBoundary>

        <KakaoChannelSection
          kakaoChannelUrl={config.data?.kakaoChannelUrl}
          onKakaoClick={() => track({ eventType: "kakao_click", path: "/", visitorId, ...attribution })}
        />

        <CustomerSiteSection customerSiteUrl={customerSiteUrl} />
      </main>

      <ErrorBoundary>
        <SiteFooter />
      </ErrorBoundary>
    </div>
  );
}
