import React, { useEffect, useMemo } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { usePageEntrance, useTabPageTransition } from "@/components/PageTransition";
import { SiteFooter } from "@/components/SiteFooter";
import { trpc } from "@/lib/trpc";
import { track as trackEvent } from "@/lib/track";
import { getAttribution, getVisitorId } from "@/lib/attribution";

const features = [
  {
    number: "01",
    title: <>누구에게도 간섭받지 않는<br />자유로운 활동시간</>,
    body: <>직장생활이나 내 사업을 하면서도 출/퇴근, 영업 강요도 없기에 <strong>내 상황에 맞게</strong> 일할 수 있어요!</>,
    image: "/manus-storage/coway-merit-flexible-time_10ecbb24.jpg",
    alt: "휴대폰을 확인하며 여유롭게 활동하는 남성",
    tags: ["#프로N잡러", "#자유로운활동", "#직장인투잡", "#집에서활동하기", "#용돈마련"],
  },
  {
    number: "02",
    title: <>부수입 창출의 기회</>,
    body: <>내가 필요한 코웨이 제품을 주문하고 수수료로 <strong>페이백</strong> 받으니 좋아요. 코웨이 제품이 필요한 지인에게 틈틈이 판매하며 부수입을 만들 수도 있어요!</>,
    image: "/manus-storage/coway-merit-income_db7096b6.jpg",
    alt: "태블릿으로 정보를 공유하는 두 사람",
    tags: ["#부수입창출", "#직장인부업", "#주부부업", "#아이학원비마련", "#비상금만들기"],
  },
  {
    number: "03",
    title: <>능력에 따른 수입</>,
    body: <>내가 노력한 만큼 받을 수 있는 소득으로 만족과 즐거움을 느끼면서 일할 수 있어요!</>,
    image: "/manus-storage/coway-merit-performance_432a64a6.jpg",
    alt: "홈 오피스에서 자신의 시간을 관리하는 여성",
    tags: ["#고소득", "#재테크", "#부수입", "#경제적자유"],
  },
  {
    number: "04",
    title: <>처음 시작하는 공식대리점을 위한<br />활동지원금 운영</>,
    body: null,
    note: null,
    image: "/manus-storage/coway-merit-support_1adb263d.jpg",
    alt: "스마트폰으로 프로그램을 학습하는 여성",
    tags: ["#지원금", "#수익창출도전하기"],
  },
];

export default function Strength() {
  const attribution = useMemo(() => getAttribution(), []);
  const visitorId = useMemo(() => getVisitorId(), []);
  const { mutate: track } = trpc.public.track.useMutation();
  const config = trpc.public.config.useQuery();
  const isEntering = usePageEntrance();
  const { isLeaving } = useTabPageTransition();

  const claims = config.data?.recruitingClaims;
  const evidenceNote = claims?.evidenceNote?.trim();
  const hasEvidence = Boolean(evidenceNote);
  const supportMaxAmount = hasEvidence ? claims?.supportMaxAmount : undefined;
  const supportCondition = claims?.supportCondition || "내부기준 충족시 지급";
  const asOf = claims?.asOf;
  const asOfText = asOf ? ` (기준: ${asOf})` : "";

  const featureFourBody = supportMaxAmount ? (
    <>초기 활동하시는 분들을 위해 최대 <strong>{(supportMaxAmount / 10000).toLocaleString()}만원의 활동지원금</strong>을 지급하고 있어요! 한 달에 한 건만 해도 충분히 받아 가실 수 있어요.</>
  ) : (
    <>활동지원금 제도 운영(세부 기준은 상담 시 안내)</>
  );
  const featureFourNote = supportMaxAmount ? `* ${supportCondition}${asOfText} ※ ${evidenceNote}` : null;

  useEffect(() => {
    track({ eventType: "page_view", path: "/strength", visitorId, ...attribution });
    trackEvent("page_view", "/strength");
  }, [attribution, track, visitorId]);

  return (
    <div className={`page strength-page transition-page ${isEntering ? "page-entering" : ""} ${isLeaving ? "page-leaving" : ""}`}>
      <main id="strength-top" className="max-w-[1168px] mx-auto px-4 py-8">
        <section className="text-center py-12 sm:py-16">
          <span className="inline-block px-3 py-1 rounded-full bg-muted text-foreground text-xs font-bold mb-3">
            COWAY SECOND JOB
          </span>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-foreground leading-tight mb-4">
            내 일상에 더하는<br />네 가지 특장점
          </h1>
          <p className="text-base text-muted-foreground max-w-[480px] mx-auto leading-relaxed">
            나에게 맞는 시간과 방식으로 시작하고,<br />노력한 만큼 새로운 기회를 만들어 보세요.
          </p>
        </section>

        <section className="text-center py-6 mb-8 border-y border-[oklab(0_0_0/0.06)]">
          <p className="text-sm sm:text-base font-semibold text-foreground m-0">
            삶의 흐름을 바꾸지 않고도, <strong>새로운 가능성</strong>을 더할 수 있어요.
          </p>
        </section>

        <div className="space-y-16">
          {features.map((feature, index) => {
            const body = feature.number === "04" ? featureFourBody : feature.body;
            const note = feature.number === "04" ? featureFourNote : feature.note;
            const rotation = index % 2 === 0 ? -3 : 3;

            return (
              <section
                key={feature.number}
                className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center rounded-xl bg-card border border-border p-6 sm:p-10 shadow-[var(--shadow-subtle)]"
              >
                <div className="order-2 lg:order-1">
                  <span className="text-xs font-bold text-muted-foreground block mb-1">{feature.number}</span>
                  <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3 leading-snug">
                    {feature.title}
                  </h2>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed mb-3">
                    {body}
                  </p>
                  {note && (
                    <p className="text-xs text-muted-foreground mb-4">
                      {note}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1.5 mt-4">
                    {feature.tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-xs font-semibold px-2.5 py-1 rounded-full bg-muted text-foreground"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <figure
                  className="polaroid order-1 lg:order-2 rounded-xl overflow-hidden bg-card border border-border p-3 shadow-[var(--shadow-md)] mx-auto max-w-[480px] w-full"
                  style={{ transform: `rotate(${rotation}deg)` }}
                >
                  <img
                    src={feature.image}
                    alt={feature.alt}
                    width={760}
                    height={570}
                    loading="lazy"
                    decoding="async"
                    className="w-full aspect-[4/3] object-cover rounded-[16px]"
                  />
                  <figcaption className="text-[11px] text-muted-foreground text-center pt-2 font-mono">
                    COWAY SECOND JOB / {feature.number}
                  </figcaption>
                </figure>
              </section>
            );
          })}
        </div>

        <section className="text-center py-16 mt-12">
          <span className="text-xs font-bold text-muted-foreground block mb-2">FIND YOUR WAY</span>
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-6">
            지금 내게 맞는<br />활동 방식을 알아보세요.
          </h2>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-6">
            <a href="/apply" className="rainbow-outline inline-flex items-center gap-1 px-5 py-2.5 text-sm font-bold text-foreground">
              상담 신청하기 <ChevronRight size={15} />
            </a>
          </div>
          <a
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground hover:opacity-75 transition-opacity"
          >
            <ArrowLeft size={16} /> 공식대리점 소개로 돌아가기
          </a>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
