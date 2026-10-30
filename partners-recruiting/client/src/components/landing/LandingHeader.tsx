import React, { useState } from "react";

export interface LandingHeaderProps {
  hide?: {
    calc?: boolean;
    reviews?: boolean;
  };
}

export function LandingHeader({ hide }: LandingHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="hd">
      <div className="ed hd__row">
        <a className="logo" href="#top" aria-label="장팀장렌탈 처음으로">
          <img src="/landing/logo.png" alt="장팀장렌탈" width="1206" height="241" />
          <small>렌탈 소개 부업</small>
        </a>
        <nav className="tabs" aria-label="페이지 메뉴">
          <a href="#what" className="is-on">하는 일</a>
          {!hide?.calc && <a href="#calc">수입 계산</a>}
          <a href="#compare">다른 부업과 비교</a>
          {!hide?.reviews && <a href="#reviews">활동 후기</a>}
          <a href="#faq">자주 묻는 질문</a>
        </nav>
        <div className="hd__cta">
          <a className="btn btn--primary btn--sm" href="#apply" data-sheet data-ev="cta_header">
            문의하기
          </a>
        </div>
      </div>
      <nav className="mtabs" aria-label="페이지 메뉴 (모바일)">
        <a href="#what" className="is-on">하는 일</a>
        {!hide?.calc && <a href="#calc">수입 계산</a>}
        <a href="#compare">비교</a>
        {!hide?.reviews && <a href="#reviews">후기</a>}
        <a href="#faq">FAQ</a>
        <a href="#apply">상담 신청</a>
      </nav>
    </header>
  );
}
