import React from "react";

export interface LandingVsProps {
  onInquiry?: () => void;
}

export function LandingVs({ onInquiry }: LandingVsProps) {
  const handleInquiryClick = () => {
    if (onInquiry) {
      onInquiry();
    } else {
      const el = document.getElementById("apply");
      if (el) el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section className="ch" aria-labelledby="vsTitle">
      <div className="ch__side">
        <div className="ch__ico" aria-hidden="true">💡</div>
        <h2 className="ch__t" id="vsTitle">
          같은 정수기인데,<br />
          <span className="mark">왜 소개로 살까요</span>
        </h2>
        <p className="ch__d">이게 소개가 되는 이유</p>
      </div>
      <div className="ch__body">
        <div className="vs">
          <div className="mc mc--soft">
            <h3>처음 연락 온 곳에서 바로 가입</h3>
            <b className="big">안내받은 혜택만</b>
          </div>
          <div className="mc mc--blue">
            <h3>소개받고 비교한 뒤 가입</h3>
            <b className="big">받을 수 있는 혜택 전부 확인</b>
            <ul>
              <li>모델별 혜택 비교</li>
              <li>약정·관리 방식 맞추기</li>
              <li>카드 제휴 할인 확인</li>
            </ul>
          </div>
        </div>
        <p className="note">*혜택은 제품·시기·조건마다 달라 상담에서 확인합니다</p>
        <button className="stripe" type="button" data-sheet data-ev="cta_vs" onClick={handleInquiryClick}>
          약정 끝나 가는 지인이 있다면<small>문의하기 ›</small>
        </button>
      </div>
    </section>
  );
}
