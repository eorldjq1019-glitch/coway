import React, { useState } from "react";
import { V3_FAQ } from "./v3Data";

/** 09 자주 묻는 질문 — 한 번에 하나만 펼침, + 45° 회전 */
export function V3Faq() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="faq">
      <h2>자주 묻는 질문</h2>
      <div className="faq-box">
        {V3_FAQ.map(([q, a], i) => (
          <div className={`faq-item${open === i ? " open" : ""}`} key={q}>
            <button className="faq-q" type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
              <span>{q}</span><i>+</i>
            </button>
            <div className="faq-a">{a}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** 11 상담 전 확인사항 */
export function V3Check() {
  return (
    <section className="check center">
      <span className="chip blue">상담 전 확인사항</span>
      <h2 className="sec-title"><span>두 가지만</span> 확인하면<br />상담이 빨라집니다</h2>
      <p className="sub">지금 쓰고 계신 정수기 정보를 미리 확인해 주세요.</p>
      <div style={{ textAlign: "left" }}>
        <div className="citem"><i>💧</i><strong>현재 사용 중인 정수기 브랜드</strong></div>
        <div className="citem"><i>📅</i><strong>기존 정수기 약정 만료 여부</strong></div>
        <div className="cinfo"><b>!</b><span>약정(의무사용기간) 만료일, 잔여 계약기간, 중도 해지 시 위약금까지 확인해 주시면 더 정확한 견적을 안내드릴 수 있습니다.</span></div>
      </div>
    </section>
  );
}

/** 12 푸터 — 샘플의 사업자 정보 그대로. 약관 링크는 이 앱의 /privacy · /terms */
export function V3Footer() {
  return (
    <footer className="ft">
      <strong>장팀장렌탈 &nbsp;|&nbsp; 대표: 장종호</strong>
      <p className="biz">사업자등록번호: 783-61-00917<br />주소: 경상남도 김해시 내덕로148번길 38-7, 3층 302호(내덕동)<br />이메일: eorldjq1019@gmail.com</p>
      <p className="links"><a href="/privacy">개인정보처리방침</a> &nbsp;|&nbsp; <a href="/terms">이용약관</a></p>
      <p className="copy">© 2026 장팀장렌탈. All rights reserved.</p>
    </footer>
  );
}

/** 하단 고정 CTA */
export function V3Sticky({ onCounsel }: { onCounsel: () => void }) {
  return (
    <div className="sticky">
      <span className="bubble">상담 신청 시 조건 안내</span>
      <button className="go" type="button" id="v3Bar" data-ev="cta_bar" onClick={onCounsel}>최대 30만원 받고 정수기 렌탈 &nbsp;›</button>
    </div>
  );
}
