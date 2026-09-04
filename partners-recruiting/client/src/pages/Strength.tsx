/* Coway Partners strengths — 소개 페이지의 고정 폭, 화이트·블루 리듬을 계승하고 고해상도 캠페인 이미지를 핵심으로 사용한다. */
import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowUp, ChevronRight, Share2 } from "lucide-react";
import { usePageEntrance, useTabPageTransition } from "@/components/PageTransition";
import { TextSizeControl } from "@/components/TextSizeControl";
import { SiteFooter } from "@/components/SiteFooter";
import { trpc } from "@/lib/trpc";
import { getAttribution, getVisitorId } from "@/lib/attribution";

const features = [
  {
    number: "01",
    title: <>누구에게도 간섭받지 않는<br />자유로운 활동시간</>,
    body: <>직장생활이나 내 사업을 하면서도 출/퇴근, 영업 강요도 없기에 <strong>내 상황에 맞게</strong> 일할 수 있어요!</>,
    image: "/manus-storage/coway-merit-flexible-time_10ecbb24.jpg",
    alt: "휴대폰을 확인하며 여유롭게 활동하는 남성",
    tags: ["#프로N잡러", "#자유로운활동", "#직장인투잡", "#집에서돈벌기", "#용돈벌기"],
  },
  {
    number: "02",
    title: <>부수입 창출의 기회</>,
    body: <>내가 필요한 코웨이 제품을 주문하고 수수료로 <strong>페이백</strong> 받으니 좋아요. 코웨이 제품이 필요한 지인에게 틈틈이 판매하며 부수입을 만들 수도 있어요!</>,
    image: "/manus-storage/coway-merit-income_db7096b6.jpg",
    alt: "태블릿으로 정보를 공유하는 두 사람",
    tags: ["#부수입창출", "#직장인부업", "#주부부업", "#아이학원비벌기", "#비상금만들기"],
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
    title: <>처음 시작하는 파트너스를 위한<br />활동지원금 운영</>,
    body: null,
    note: null,
    image: "/manus-storage/coway-merit-support_1adb263d.jpg",
    alt: "스마트폰으로 프로그램을 학습하는 여성",
    tags: ["#지원금", "#수익창출도전하기"],
  },
];

export default function Strength() {
  const [shared, setShared] = useState(false);
  const attribution = useMemo(() => getAttribution(), []);
  const visitorId = useMemo(() => getVisitorId(), []);
  const { mutate: track } = trpc.public.track.useMutation();
  const config = trpc.public.config.useQuery();
  const isEntering = usePageEntrance();
  const { isLeaving, navigateWithTransition } = useTabPageTransition();

  const claims = config.data?.recruitingClaims;
  const supportMaxAmount = claims?.supportMaxAmount;
  const supportCondition = claims?.supportCondition || "내부기준 충족시 지급";
  const asOf = claims?.asOf || "2026-09";

  const featureFourBody = supportMaxAmount ? (
    <>초기 활동하시는 분들을 위해 최대 <strong>{(supportMaxAmount / 10000).toLocaleString()}만원의 활동지원금</strong>을 지급하고 있어요! 한 달에 한 건만 해도 충분히 받아 가실 수 있어요.</>
  ) : (
    <>활동지원금 제도 운영(세부 기준은 상담 시 안내)</>
  );
  const featureFourNote = `* ${supportCondition} (기준: ${asOf})`;

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion || !("IntersectionObserver" in window)) {
      sections.forEach((section) => section.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }),
      { threshold: 0.14, rootMargin: "0px 0px -8% 0px" },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const share = async () => {
    const data = { title: "코웨이 파트너스 특장점", text: "코웨이 파트너스 특장점", url: window.location.href };
    if (navigator.share) await navigator.share(data);
    else { await navigator.clipboard?.writeText(window.location.href); setShared(true); window.setTimeout(() => setShared(false), 1600); }
  };

  return (
    <div className={`coway-page strength-page transition-page ${isEntering ? "page-entering" : ""} ${isLeaving ? "page-leaving" : ""}`}>
      <header className="coway-header">
        <div className="coway-topbar">
          <a className="coway-logo" href="/" aria-label="코웨이 파트너스 홈"><img src="/manus-storage/rental-guide-logo.webp" alt="코웨이" width={24} height={24} className="coway-logo-mark" /><small>파트너스</small></a>
          <TextSizeControl />
          <button type="button" className="share-button" onClick={share}><Share2 size={12} />{shared ? "복사됨" : "공유"}</button>
        </div>
        <nav className="coway-tabs" aria-label="주요 메뉴"><a href="/" onClick={(event) => navigateWithTransition(event, "/")}>파트너스란?</a><a className="active" href="/strength" aria-current="page" onClick={(event) => navigateWithTransition(event, "/strength")}>특장점</a></nav>
      </header>

      <main id="strength-top" className="public-content-frame">
        <section className="strength-hero section-pad public-section">
          <p className="strength-kicker">COWAY PARTNERS</p>
          <h1>내 일상에 더하는<br /><span>네 가지 특장점</span></h1>
          <p>나에게 맞는 시간과 방식으로 시작하고,<br />노력한 만큼 새로운 기회를 만들어 보세요.</p>
          <div className="strength-orb orb-one" /><div className="strength-orb orb-two" /><div className="strength-grid" />
        </section>

        <section className="strength-intro section-pad public-section" data-reveal="true"><p>삶의 흐름을 바꾸지 않고도,<br /><strong>새로운 가능성</strong>을 더할 수 있어요.</p><span>SCROLL TO DISCOVER</span></section>

        <div className="strength-features">
          {features.map((feature, index) => {
            const body = feature.number === "04" ? featureFourBody : feature.body;
            const note = feature.number === "04" ? featureFourNote : feature.note;
            return (
              <section className="strength-feature public-section" key={feature.number} data-reveal="true">
                <div className="section-pad"><div className="strength-count"><span>{feature.number}</span><i /></div><h2>{feature.title}</h2><p className="strength-description">{body}</p>{note && <p className="strength-note">{note}</p>}</div>
                <figure className="merit-photo"><img src={feature.image} alt={feature.alt} width={760} height={570} loading="lazy" decoding="async" /><figcaption className="photo-index">COWAY PARTNERS / {feature.number}</figcaption></figure>
                <div className="section-pad tag-wrap">{feature.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
                {index < features.length - 1 && <div className="feature-line" />}
              </section>
            );
          })}
        </div>

        <section className="strength-close section-pad public-section" data-reveal="true"><p className="strength-kicker">FIND YOUR WAY</p><h2>지금 내게 맞는<br />활동 방식을 알아보세요.</h2><a href="/" className="strength-back"><ArrowLeft size={16} /> 파트너스 소개로 돌아가기</a></section>
      </main>

      <SiteFooter />
      <button type="button" className="to-top" onClick={() => document.getElementById("strength-top")?.scrollIntoView({ behavior: "smooth" })} aria-label="맨 위로 이동"><ArrowUp size={16} /></button>
      <a className="consult-bar" href="/apply" onClick={() => track({ eventType: "cta_click", path: "/strength", visitorId, ...attribution })}>상담 신청하기 <ChevronRight size={17} /></a>
    </div>
  );
}
