/* Coway Partners faithful recreation — 원본의 고정 폭 캠페인 흐름, 카피, 자산과 하단 CTA를 우선한다. */
import { useEffect, useMemo, useState } from "react";
import { ArrowUp, ChevronRight, MessageCircle, Search, Share2, X } from "lucide-react";
import { usePageEntrance, useTabPageTransition } from "@/components/PageTransition";
import { HomeHeroSwiper } from "@/components/HomeHeroSwiper";
import { TextSizeControl } from "@/components/TextSizeControl";
import { SiteFooter } from "@/components/SiteFooter";
import { IncomeSimulator } from "@/components/IncomeSimulator";
import { AssuranceBadges } from "@/components/AssuranceBadges";
import { trpc } from "@/lib/trpc";
import { getAttribution, getVisitorId } from "@/lib/attribution";

const faqs = [
  { id: "eligibility", category: "지원", question: "지원 자격이 있나요?", answer: "만 19세 이상 내국인이라면 누구나 지원할 수 있어요. 성별, 연령, 학력, 경력, 직업은 무관합니다." },
  { id: "anyone", category: "활동", question: "정말 누구나 할 수 있나요?", answer: "상담 신청을 완료하면 담당자가 배정되어 교육안내부터 수수료 발생까지 활동하시는데 어려움이 없도록 적극 도와드릴 거예요." },
  { id: "training", category: "교육", question: "교육은 어떻게 진행되나요?", answer: "총 20분의 업무교육과 2시간의 산업안전교육, 12분의 정보보안교육 등 온라인 교육이 진행됩니다." },
  { id: "insurance", category: "보험", question: "산재/고용보험에 가입 되나요?", answer: "코웨이 파트너스는 코웨이와 근로계약 관계에 있는 직원이 아닙니다. 다만 관련 법령상 특수형태근로종사자로서 산재보험과 고용보험에 의무가입 됩니다.\n※ 관련 법령 및 코웨이 파트너스 운영 기준에 따름(기준: 2026-09)" },
  { id: "faq-work-notice", category: "직장인", question: "회사에 부업 사실이 통보되나요?", answer: "아닙니다. 코웨이 파트너스는 3.3% 사업소득으로 처리되어 회사나 외부 기관에 별도 통보되지 않습니다." },
  { id: "faq-work-insurance", category: "직장인", question: "현재 직장의 4대보험에 영향이 있나요?", answer: "직장 가입자의 4대보험 자격이나 납부 기준에 변동이 없으므로 안심하고 활동하실 수 있습니다." },
  { id: "faq-work-freedom", category: "직장인", question: "출퇴근이나 정해진 활동 시간이 있나요?", answer: "출퇴근이나 의무 실적 없이 원하는 시간에 스마트폰으로 자유롭게 활동하실 수 있습니다." },
];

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

const faqKeywords = ["지원 자격", "교육", "보험", "수수료", "직장인"];
const faqCategories = ["전체", "지원", "활동", "교육", "보험", "직장인"];

function goTo(id: string) { document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }); }

export function resolveCareerScenarios(
  data: Array<{ pretext: string; title: string; story: string; tag: string; imageUrl: string; alt: string }> | undefined
) {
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
  const isEntering = usePageEntrance();
  const { isLeaving, navigateWithTransition } = useTabPageTransition();
  const attribution = useMemo(() => getAttribution(), []);
  const visitorId = useMemo(() => getVisitorId(), []);
  const { mutate: track } = trpc.public.track.useMutation();
  const config = trpc.public.config.useQuery();
  const careerCardsQuery = trpc.public.careerCards.useQuery();

  const scenarios = useMemo(() => {
    return resolveCareerScenarios(careerCardsQuery.data);
  }, [careerCardsQuery.data]);

  useEffect(() => { track({ eventType: "page_view", path: "/", visitorId, ...attribution }); }, [attribution, track, visitorId]);
  const normalizedFaqQuery = faqQuery.trim().toLowerCase();
  const filteredFaqs = faqs.filter(({ category, question, answer }) => (faqCategory === "전체" || category === faqCategory) && `${question} ${answer}`.toLowerCase().includes(normalizedFaqQuery));
  const share = async () => {
    const data = { title: "코웨이 파트너스", text: "코웨이 파트너스 상담신청", url: window.location.href };
    if (navigator.share) await navigator.share(data);
    else await navigator.clipboard?.writeText(window.location.href);
  };

  return (
    <div className={`coway-page transition-page ${isEntering ? "page-entering" : ""} ${isLeaving ? "page-leaving" : ""}`}>
      <header className="coway-header">
        <div className="coway-topbar">
          <a className="coway-logo" href="#top" aria-label="코웨이 파트너스 홈"><img src="/manus-storage/rental-guide-logo.webp" alt="코웨이" className="coway-logo-mark" /><small>파트너스</small></a>
          <TextSizeControl />
          <button type="button" className="share-button" onClick={share}><Share2 size={12} />공유</button>
        </div>
        <nav className="coway-tabs" aria-label="주요 메뉴"><a className="active" href="/" onClick={(event) => navigateWithTransition(event, "/")}>파트너스란?</a><a href="/strength" onClick={(event) => navigateWithTransition(event, "/strength")}>특장점</a></nav>
      </header>

      <main id="top">
        <section id="about" className="intro">
          <div className="section-pad"><p className="eyeline">직장이 있어도 OK!</p><h1 className="section-title">코웨이 파트너스란?</h1></div>
          <HomeHeroSwiper config={config.data} />
          <div className="intro-copy"><p className="lead-copy">코웨이의 새로운 세일즈 플랫폼!</p><p className="body-copy">코웨이 제품 구매 또는 판매로 수익 창출을 할 수 있어요. 언제 어디서나 희망하는 주변 지인에게 추천 제품 링크를 보내고 상담하여 부수입을 만들어 보세요!</p></div>
        </section>

        <section id="strength" className="square-section section-pad">
          <p className="eyeline">시간과 장소 상관없이 언제 어디서나<br />휴대폰 하나로 부수입 창출!</p>
          <h2 className="section-title">방법은 쉽고 간단해요!</h2>
          <ol className="process-list">
            <li className="process-item"><span className="process-icon"><img src="/manus-storage/coway-title-icon-1_d8c32152.svg" alt="" loading="lazy" decoding="async" /></span><div><p className="process-label">01<span>상담신청</span></p><p className="process-desc">담당자가 배정되어 교육안내부터<br />수수료 발생까지 도와줄 거예요!</p></div></li>
            <li className="process-item"><span className="process-icon"><img src="/manus-storage/ico_sub_bg_02-2dd7faa2da0335ac2a2d4175a506d9f2_753476ef.svg" alt="" loading="lazy" decoding="async" /></span><div><p className="process-label">02<span>온라인 강의 수강</span></p><p className="process-desc">휴대폰으로 20분만 수강하면<br />즉시 활동 가능!</p><p className="process-warn">※ 이수 후 산업안전교육(120분), 정보보안교육(12분) 추가수강(법정필수교육)</p></div></li>
            <li className="process-item"><span className="process-icon"><img src="/manus-storage/coway-title-icon-5_15dac75c.svg" alt="" loading="lazy" decoding="async" /></span><div><p className="process-label">03<span>수익창출</span></p><p className="process-desc">파트너스 전용 앱으로 상담부터<br />주문입력까지 한번에 OK!</p></div></li>
          </ol>
        </section>

        <IncomeSimulator />
        <AssuranceBadges />

        <section className="career-section section-pad">
          <p className="eyeline">처음부터 혼자 고민하지 않도록</p><h2 className="section-title">내게 맞는<br />활동 시작 방식</h2>
          <div className="career-track" aria-label="코웨이 파트너스 활동 시나리오">
            {scenarios.map((scenario, index) => (
              <article key={`${scenario.tag}-${index}`} className={`career-card ${scenario.cls}`}>
                <div className="career-card-img-wrap">
                  <img
                    src={scenario.image}
                    alt={scenario.alt}
                    loading="lazy"
                    decoding="async"
                    className="career-card-img"
                  />
                </div>
                <div className="career-card-body">
                  <p className="career-pre">{scenario.pre}</p>
                  <h3 className="career-amount">{scenario.title}</h3>
                  <p className="career-story">{scenario.story}</p>
                  <div className="career-bottom">
                    <p className="career-job">{scenario.tag}</p>
                    <p className="career-name">상담 신청 후 현재 단계에 맞는 안내를 받아보세요.</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="faq-section section-pad">
          <h2 className="section-title">자주묻는 질문</h2>
          <div className="faq-categories" role="tablist" aria-label="FAQ 카테고리">{faqCategories.map((category) => <button key={category} type="button" role="tab" aria-selected={faqCategory === category} className={faqCategory === category ? "active" : ""} onClick={() => { setFaqCategory(category); setOpenFaq(null); }}>{category}</button>)}</div>
          <div className="faq-keywords" aria-label="추천 검색어">{faqKeywords.map((keyword) => <button type="button" key={keyword} onClick={() => { setFaqQuery(keyword); setOpenFaq(null); }}>{keyword}</button>)}</div>
          <div className="faq-search-wrap">
            <Search size={18} aria-hidden="true" />
            <input value={faqQuery} onChange={(event) => { setFaqQuery(event.target.value); setOpenFaq(null); }} placeholder="궁금한 내용을 검색해 보세요" aria-label="자주 묻는 질문 검색" />
            {faqQuery && <button type="button" onClick={() => { setFaqQuery(""); setOpenFaq(null); }} className="faq-clear" aria-label="검색어 지우기"><X size={16} /></button>}
          </div>
          <p className="faq-result-status" aria-live="polite">{normalizedFaqQuery ? <><strong>{filteredFaqs.length}</strong>개의 질문을 찾았어요.</> : "질문 또는 답변의 키워드를 검색할 수 있어요."}</p>
          <div className="faq-list">
            {filteredFaqs.map(({ id, question, answer }) => {
              const isOpen = openFaq === id;
              return <div className="faq-item" key={id}>
                <button type="button" onClick={() => setOpenFaq(isOpen ? null : id)} className={`faq-question ${isOpen ? "open" : ""}`} aria-expanded={isOpen} aria-controls={`faq-answer-${id}`}><span>Q. {question}</span><span className="plus">+</span></button>
                <div id={`faq-answer-${id}`} className={`faq-answer-wrap ${isOpen ? "open" : ""}`}><div className="faq-answer">{answer}</div></div>
              </div>;
            })}
            {filteredFaqs.length === 0 && <div className="faq-empty"><p>검색 결과가 없어요.</p><span>다른 키워드로 다시 검색해 보세요.</span></div>}
          </div>
        </section>

        <section className="contact-panel section-pad"><span>ONE MORE WAY</span><h2>더 빠른 상담이 필요하다면</h2><p>카카오 채널을 통해 간편하게 문의하실 수 있어요.</p>{config.data?.kakaoChannelUrl ? <a onClick={() => track({ eventType: "kakao_click", path: "/", visitorId, ...attribution })} href={config.data.kakaoChannelUrl} target="_blank" rel="noreferrer"><MessageCircle size={17} /> 카카오 상담하기</a> : <p className="contact-preparing">카카오 상담 채널은 곧 연결됩니다.</p>}<a className="tools-entry" href="/tools">활동 도구·교육 자료 둘러보기 <ChevronRight size={15} /></a></section>
        <section className="coway-link-banner"><h2 className="banner-title">우리 집에 필요한<br /><strong>코웨이 제품을<br />더 알고 싶다면?</strong></h2><a href="https://eorldjq1019-glitch-coway-4dsk.vercel.app/" target="_blank" rel="noreferrer" className="banner-button">홈페이지 방문하기 <ChevronRight size={14} /></a></section>
      </main>

      <SiteFooter />
      <button type="button" className="to-top" onClick={() => goTo("top")} aria-label="맨 위로 이동"><ArrowUp size={16} /></button>
      <a className="consult-bar" href="/apply" onClick={() => track({ eventType: "cta_click", path: "/", visitorId, ...attribution })}>상담 신청하기</a>
    </div>
  );
}
