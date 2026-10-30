import React from "react";
import { LandingText } from "./LandingText";

export function LandingSteps() {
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
        <ol className="phones" id="phones">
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
        <div className="dots" id="phoneDots" role="group" aria-label="단계 넘기기"></div>
        <p className="note"><LandingText k="steps.note" /></p>
      </div>
    </section>
  );
}
