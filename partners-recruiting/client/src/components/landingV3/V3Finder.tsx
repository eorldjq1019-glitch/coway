import React, { useEffect, useState } from "react";
import { V3_FINDER, finderThreeList, type FinderState } from "./v3Data";

function FSel({ step, value, list, open, onToggle, onPick }: {
  step: number; value: string; list: string[]; open: boolean; onToggle: (step: number) => void; onPick: (v: string) => void;
}) {
  return (
    <div className={`fsel${open ? " on" : ""}`} data-step={step}>
      <button type="button" className={value ? "" : "empty"} onClick={(e) => { e.stopPropagation(); if (list.length || open) onToggle(step); }}>
        {value || "선택"}
      </button>
      <ul>{list.map((v) => <li key={v} onClick={(e) => { e.stopPropagation(); onPick(v); }}>{v}</li>)}</ul>
    </div>
  );
}

/** 10 맞춤형 견적 보기 — '원하는 제품 찾기' 3단 선택 → 상담 모달 메모로 넘김 */
export function V3Quote({ finder, setFinder, onCounsel }: {
  finder: FinderState; setFinder: (f: FinderState) => void; onCounsel: (fromFinder: boolean) => void;
}) {
  const [openStep, setOpenStep] = useState<number | null>(null);
  useEffect(() => {
    const close = () => setOpenStep(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  const toggle = (s: number) => setOpenStep(openStep === s ? null : s);
  const o = finder.one ? V3_FINDER[finder.one] : null;
  const pick = (step: number) => (v: string) => {
    if (step === 1) setFinder({ one: v, two: "", three: "" });
    else if (step === 2) setFinder({ ...finder, two: v, three: "" });
    else setFinder({ ...finder, three: v });
    setOpenStep(null);
  };

  return (
    <section className="quote" id="quote">
      <div className="ico" aria-hidden="true">💧</div>
      <span className="tagline">나에게 맞는 정수기는?</span>
      <h2><b>맞춤형</b> 견적 보기</h2>
      <p className="desc">※ 미성년자 및 신용 정보에 제약이 있는 경우<br />렌탈 신청이 제한될 수 있습니다.</p>
      <div className="finder">
        <div className="line"><span>나는</span>
          <FSel step={1} value={finder.one} list={Object.keys(V3_FINDER)} open={openStep === 1} onToggle={toggle} onPick={pick(1)} />
          <span>를 구매하고 싶어요.</span></div>
        <div className={`line${o && !o.two ? " disabled" : ""}`}>
          <FSel step={2} value={finder.two} list={o?.two ?? []} open={openStep === 2} onToggle={toggle} onPick={pick(2)} />
          <span className="text-3">{o?.text3 ?? "기능의"}</span></div>
        <div className="line">
          <FSel step={3} value={finder.three} list={finderThreeList(finder)} open={openStep === 3} onToggle={toggle} onPick={pick(3)} />
          <span>제품이 필요해요.</span></div>
        <div className="seller"><div><small>상담 전문가</small><br /><strong>장팀장</strong></div>
          <button className="btn-primary" type="button" data-ev="cta_finder" onClick={() => onCounsel(true)}>상담 요청</button></div>
      </div>
      <div className="cta-wrap">
        <button className="btn-primary" type="button" data-ev="cta_quote" onClick={() => onCounsel(false)}>최저가 견적 받기 &nbsp;›</button>
        <p className="safe">신청한다고 가입·결제되지 않아요 · 상담 무료</p>
      </div>
    </section>
  );
}
