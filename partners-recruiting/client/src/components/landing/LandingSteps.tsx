import React from "react";

export function LandingSteps() {
  return (
    <section className="ch" id="steps" aria-labelledby="stepTitle">
      <div className="ch__side">
        <div className="ch__ico" aria-hidden="true">📲</div>
        <h2 className="ch__t" id="stepTitle">
          문의 한 번이면<br />
          <span className="mark">담당자가 끝까지</span>
        </h2>
        <p className="ch__d">문의부터 첫 입금까지 4단계</p>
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
              <h3>무료 상담 문의</h3>
              <p>원하는 시간과 연락 방법을 고르면 담당 매니저가 배정돼요.</p>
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
              <h3>지점 담당자 안내</h3>
              <p>하는 일과 수수료를 먼저 듣고, 계약과 시작 자료를 안내받아요.</p>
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
              <h3>전용 앱으로 접수</h3>
              <p>지인이 렌탈을 원하면 앱으로 바로 접수해요. 사용법은 담당자가 알려 드려요.</p>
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
              <h3>다음 달 말일 입금</h3>
              <p>계약이 확정된 다음 달 말일, 3.3%를 뗀 금액이 등록 계좌로 들어와요.</p>
            </div>
          </li>
        </ol>
        <div className="dots" id="phoneDots" role="group" aria-label="단계 넘기기"></div>
        <p className="note">앱 화면은 이해를 돕기 위한 예시이며 실제 화면과 다를 수 있습니다.</p>
      </div>
    </section>
  );
}
