import React, { useEffect, useState, useRef } from "react";
import { LandingText } from "./LandingText";

const STEP_COUNT = 4;

export function LandingSteps() {
  const [cur, setCur] = useState(0);
  const railRef = useRef<HTMLOListElement>(null);
  const holdRef = useRef(false);
  const inViewRef = useRef(false);
  const curRef = useRef(0);
  curRef.current = cur;

  const show = (i: number) => {
    const nextCur = (i + STEP_COUNT) % STEP_COUNT;
    setCur(nextCur);
    const rail = railRef.current;
    if (!rail) return;
    const items = rail.querySelectorAll<HTMLElement>(".ph");
    if (!items.length) return;
    const reduce = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const targetItem = items[nextCur];
    if (targetItem) {
      if (typeof rail.scrollTo === "function") {
        rail.scrollTo({
          left: targetItem.offsetLeft - rail.offsetLeft,
          behavior: reduce ? "auto" : "smooth",
        });
      } else {
        rail.scrollLeft = targetItem.offsetLeft - rail.offsetLeft;
      }
    }
  };

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;

    const reduce = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let timer: any = 0;
    const tick = () => {
      clearTimeout(timer);
      if (reduce) return;
      timer = setTimeout(() => {
        if (!holdRef.current && inViewRef.current && !document.hidden) {
          show(curRef.current + 1);
        }
        tick();
      }, 3000);
    };

    const handleScroll = () => {
      const items = Array.from(rail.querySelectorAll<HTMLElement>(".ph"));
      if (!items.length) return;
      const best = items.reduce((bestIdx, it, k) => {
        const diffK = Math.abs(it.offsetLeft - rail.offsetLeft - rail.scrollLeft);
        const diffBest = Math.abs(items[bestIdx].offsetLeft - rail.offsetLeft - rail.scrollLeft);
        return diffK < diffBest ? k : bestIdx;
      }, 0);
      setCur(best);
    };

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(([entry]) => {
        inViewRef.current = entry ? entry.isIntersecting : false;
      }, { threshold: 0.5 });
      observer.observe(rail);
      inViewRef.current = true; // default inView until observer notifies
    } else {
      inViewRef.current = true;
    }

    const onHold = () => { holdRef.current = true; };
    const onRelease = () => { holdRef.current = false; tick(); };

    const holdEvents = ["pointerenter", "touchstart", "focusin"];
    const releaseEvents = ["pointerleave", "touchend", "focusout"];

    holdEvents.forEach((ev) => rail.addEventListener(ev, onHold, { passive: true }));
    releaseEvents.forEach((ev) => rail.addEventListener(ev, onRelease, { passive: true }));
    rail.addEventListener("scroll", handleScroll, { passive: true });

    tick();

    return () => {
      clearTimeout(timer);
      observer?.disconnect();
      holdEvents.forEach((ev) => rail.removeEventListener(ev, onHold));
      releaseEvents.forEach((ev) => rail.removeEventListener(ev, onRelease));
      rail.removeEventListener("scroll", handleScroll);
    };
  }, []);

  return (
    <section className="ch" id="steps" aria-labelledby="stepTitle">
      <div className="ch__side">
        <div className="ch__ico" aria-hidden="true">📲</div>
        <h2 className="ch__t" id="stepTitle">
          <LandingText k="steps.title" />
        </h2>
        <p className="ch__d"><LandingText k="steps.desc" /></p>
      </div>
      <div className="ch__body">
        <ol className="phones" id="phones" ref={railRef}>
          <li className="ph">
            <div className="ph__dev" aria-hidden="true">
              <div className="ph__scr">
                <span className="t">문의하기</span>
                <span className="f">이름</span>
                <span className="f">010-0000-0000</span>
                <div className="chips2">
                  <span className="on">오전 9~12시</span>
                  <span>오후 12~3시</span>
                </div>
                <div className="chips2">
                  <span className="on">전화</span>
                  <span>문자</span>
                </div>
                <span className="b">문의 남기기</span>
              </div>
            </div>
            <div>
              <span className="ph__n">STEP 01</span>
              <h3><LandingText k="steps.1.title" /></h3>
              <p><LandingText k="steps.1.desc" /></p>
            </div>
          </li>
          <li className="ph">
            <div className="ph__dev" aria-hidden="true">
              <div className="ph__scr">
                <span className="t">담당 매니저</span>
                <span className="msg">안녕하세요, 담당 매니저예요.</span>
                <span className="msg">하는 일과 수수료부터 안내드릴게요.</span>
                <span className="msg me">평일 저녁만 가능해요</span>
                <span className="msg">괜찮아요! 시작 자료도 보내드릴게요.</span>
              </div>
            </div>
            <div>
              <span className="ph__n">STEP 02</span>
              <h3><LandingText k="steps.2.title" /></h3>
              <p><LandingText k="steps.2.desc" /></p>
            </div>
          </li>
          <li className="ph">
            <div className="ph__dev" aria-hidden="true">
              <div className="ph__scr">
                <span className="t">렌탈 접수</span>
                <span className="row">고객 정보 <span className="ok">✓</span></span>
                <span className="row">제품 선택 <span className="ok">✓</span></span>
                <span className="row">약정·관리 <span className="ok">✓</span></span>
                <span className="row">접수 완료 <span className="ok">✓</span></span>
                <span className="b">접수하기</span>
              </div>
            </div>
            <div>
              <span className="ph__n">STEP 03</span>
              <h3><LandingText k="steps.3.title" /></h3>
              <p><LandingText k="steps.3.desc" /></p>
            </div>
          </li>
          <li className="ph">
            <div className="ph__dev" aria-hidden="true">
              <div className="ph__scr">
                <span className="t">수수료 정산</span>
                <span className="badge2">계약 확정</span>
                <span className="c">다음 달 말일 입금</span>
                <p className="big">₩ ●●●,●●●</p>
                <span className="c">3.3% 공제 후</span>
                <span className="b">입금 내역</span>
              </div>
            </div>
            <div>
              <span className="ph__n">STEP 04</span>
              <h3><LandingText k="steps.4.title" /></h3>
              <p><LandingText k="steps.4.desc" /></p>
            </div>
          </li>
        </ol>
        <div className="dots" id="phoneDots" role="group" aria-label="단계 넘기기">
          {Array.from({ length: STEP_COUNT }).map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`${i + 1}단계 보기`}
              aria-current={cur === i ? "true" : undefined}
              onClick={() => show(i)}
            />
          ))}
        </div>
        <p className="note"><LandingText k="steps.note" /></p>
      </div>
    </section>
  );
}
export default LandingSteps;
