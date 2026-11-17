import React from "react";
import { useActiveSection } from "./useActiveSection";

export interface LandingHeaderProps {
  hide?: {
    calc?: boolean;
    reviews?: boolean;
  };
  /** 문의 모달 열기 (PL-KK3 — 랜딩에 상담 구역이 없으므로 헤더 버튼·탭은 모달로) */
  onInquiry?: () => void;
}

export function LandingHeader({ hide, onInquiry }: LandingHeaderProps) {
  const activeId = useActiveSection();
  const openInquiry = (e: React.MouseEvent) => {
    if (!onInquiry) return;
    e.preventDefault();
    onInquiry();
  };

  return (
    <header className="hd">
      <div className="ed hd__row">
        <a className="logo" href="#top" aria-label="장팀장렌탈 처음으로">
          <img src="/landing/logo.png" alt="장팀장렌탈" width="1206" height="241" />
          <small>렌탈 소개 부업</small>
        </a>
        <nav className="tabs" aria-label="페이지 메뉴">
          <a href="#what" className={activeId === "what" ? "is-on" : ""}>하는 일</a>
          {!hide?.calc && <a href="#calc" className={activeId === "calc" ? "is-on" : ""}>수입 계산</a>}
          <a href="#compare" className={activeId === "compare" ? "is-on" : ""}>다른 부업과 비교</a>
          {!hide?.reviews && <a href="#reviews" className={activeId === "reviews" ? "is-on" : ""}>활동 후기</a>}
          <a href="#faq" className={activeId === "faq" ? "is-on" : ""}>자주 묻는 질문</a>
        </nav>
        <div className="hd__cta">
          <a className="btn btn--primary btn--sm" href="#inquiry" data-sheet data-ev="cta_header" onClick={openInquiry}>
            문의하기
          </a>
        </div>
      </div>
      <nav className="mtabs" aria-label="페이지 메뉴 (모바일)">
        <a href="#what" className={activeId === "what" ? "is-on" : ""}>하는 일</a>
        {!hide?.calc && <a href="#calc" className={activeId === "calc" ? "is-on" : ""}>수입 계산</a>}
        <a href="#compare" className={activeId === "compare" ? "is-on" : ""}>비교</a>
        {!hide?.reviews && <a href="#reviews" className={activeId === "reviews" ? "is-on" : ""}>후기</a>}
        <a href="#faq" className={activeId === "faq" ? "is-on" : ""}>FAQ</a>
        <a href="#inquiry" data-sheet data-ev="cta_header_tab" onClick={openInquiry}>상담 신청</a>
      </nav>
    </header>
  );
}
export default LandingHeader;
