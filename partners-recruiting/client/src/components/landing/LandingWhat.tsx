import React from "react";

export function LandingWhat() {
  return (
    <>
      {/* 1. 하는 일 */}
      <section className="ch" id="what" aria-labelledby="whatTitle">
        <div className="ch__side">
          <div className="ch__ico" aria-hidden="true">💧</div>
          <h2 className="ch__t" id="whatTitle">
            영업 말고,<br />
            <span className="mark">소개만</span> 해요
          </h2>
          <p className="ch__d">렌탈 소개 부업이란?</p>
        </div>
        <div className="ch__body">
          <div className="mc">
            <div className="row3">
              <div>
                <i aria-hidden="true">🪙</i>
                <span>
                  <h3>가입비·교육비 0원</h3>
                  <p>제품을 사야 하거나 실적을 채워야 하는 의무도 없어요.</p>
                  <small>출처: 공식대리점 안내 FAQ</small>
                </span>
              </div>
              <div>
                <i aria-hidden="true">📱</i>
                <span>
                  <h3>출퇴근 없이 스마트폰으로</h3>
                  <p>고객이 렌탈을 원하면 전용 앱으로 바로 접수해요.</p>
                  <small>출처: 공식대리점 안내 FAQ</small>
                </span>
              </div>
              <div>
                <i aria-hidden="true">🙅</i>
                <span>
                  <h3>모집 수당 없음</h3>
                  <p>내가 소개한 고객의 렌탈 계약에만 수수료가 생겨요.</p>
                  <small>출처: 공식대리점 안내 FAQ</small>
                </span>
              </div>
            </div>
          </div>
          <div className="mc mc--soft">
            <table className="kv">
              <tbody>
                <tr>
                  <th scope="row">지원 자격</th>
                  <td>만 19세 이상 내국인 (승인은 상담 후)</td>
                </tr>
                <tr>
                  <th scope="row">수수료 지급</th>
                  <td>계약 확정 다음 달 말일</td>
                </tr>
                <tr>
                  <th scope="row">세금</th>
                  <td>사업소득 3.3% 원천징수</td>
                </tr>
                <tr>
                  <th scope="row">시작 비용</th>
                  <td><b>₩0</b></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 2. 제품 */}
      <section className="ch" aria-labelledby="catTitle">
        <div className="ch__side">
          <div className="ch__ico" aria-hidden="true">🏠</div>
          <h2 className="ch__t" id="catTitle">
            주변에 필요한 집,<br />
            <span className="mark">하나쯤</span> 있죠
          </h2>
          <p className="ch__d">소개할 수 있는 코웨이 제품 15가지</p>
        </div>
        <div className="ch__body">
          <div className="tiles" role="list">
            <div className="tile" role="listitem"><b className="tip">많이 찾는</b><i aria-hidden="true">💧</i>정수기</div>
            <div className="tile" role="listitem"><i aria-hidden="true">🌬️</i>공기청정기</div>
            <div className="tile" role="listitem"><i aria-hidden="true">🚽</i>비데</div>
            <div className="tile" role="listitem"><i aria-hidden="true">🚿</i>연수기</div>
            <div className="tile" role="listitem"><i aria-hidden="true">🛏️</i>매트리스</div>
            <div className="tile" role="listitem"><i aria-hidden="true">👔</i>의류청정기</div>
            <div className="tile" role="listitem"><i aria-hidden="true">🍳</i>전기레인지</div>
            <div className="tile" role="listitem"><i aria-hidden="true">💺</i>안마의자</div>
            <div className="tile" role="listitem"><i aria-hidden="true">💨</i>가습기</div>
            <div className="tile" role="listitem"><i aria-hidden="true">🌧️</i>제습기</div>
            <div className="tile" role="listitem"><i aria-hidden="true">❄️</i>에어컨</div>
            <div className="tile" role="listitem"><i aria-hidden="true">🗑️</i>음식물처리기</div>
            <div className="tile" role="listitem"><i aria-hidden="true">💆</i>원바디</div>
            <div className="tile" role="listitem"><i aria-hidden="true">🛌</i>안마베드</div>
            <div className="tile" role="listitem"><i aria-hidden="true">🪵</i>침대프레임</div>
          </div>
          <p className="note">공식대리점 안내 페이지의 수입 시뮬레이터 목록 기준 · 제품별 수수료는 상담 때 안내</p>
        </div>
      </section>
    </>
  );
}
