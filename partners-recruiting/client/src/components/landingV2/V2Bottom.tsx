import React from "react";
import { V2_FAQ } from "./v2Content";

export function V2Faq() {
  return (
    <section className="v2-sec" id="faq">
      <p className="v2-eyebrow">자주 묻는 질문</p>
      <h2>공식대리점 답변 그대로</h2>
      <div className="v2-fq">
        {V2_FAQ.map(([q, a]) => (
          <details key={q}><summary>{q}</summary><p>{a}</p></details>
        ))}
      </div>
    </section>
  );
}

export interface V2InquiryProps {
  onInquiry: () => void;
}

/** 문의 — 폼 대신 문의 모달(InquirySheet)만 연다 */
export function V2Inquiry({ onInquiry }: V2InquiryProps) {
  return (
    <section className="v2-sec v2-inq" id="inquiry">
      <p className="v2-eyebrow">가볍게, 상담부터</p>
      <h2>1분 무료 상담 문의</h2>
      <p className="v2-lead">만 19세 이상 내국인이 지원할 수 있어요 (승인은 상담 후).<br />신청한다고 가입·결제되지 않아요.</p>
      <button type="button" className="v2-btn v2-btn--main" data-sheet data-ev="cta_v2_inquiry" onClick={onInquiry}>
        문의 남기기
      </button>
    </section>
  );
}

export function V2Prep() {
  return (
    <section className="v2-sec">
      <p className="v2-eyebrow">상담 전에 떠올려 보세요</p>
      <h2>이것만 생각해 오시면<br />상담이 짧아져요</h2>
      <ul className="v2-prep">
        <li><b>①</b>정수기 약정이 곧 끝나는 가족·동료·이웃이 있는지</li>
        <li><b>②</b>평일 저녁·주말 중 언제 활동할 수 있는지</li>
      </ul>
      <p className="v2-tip">
        회사 통보·4대보험·세금이 걱정되면 상담 때 먼저 물어보세요. 활동 수입은 3.3% 사업소득으로 처리되며, 연간 소득 규모에 따라 종합소득세 신고나 건강보험료 산정에 반영될 수 있어요.
      </p>
    </section>
  );
}
