import React from "react";

export function LandingCompare() {
  return (
    <section className="ch" id="compare" aria-labelledby="cmpTitle">
      <div className="ch__side">
        <div className="ch__ico" aria-hidden="true">⚖️</div>
        <h2 className="ch__t" id="cmpTitle">
          다른 부업 모집과<br />
          <span className="mark">무엇이 다른가요</span>
        </h2>
        <p className="ch__d">시작 전 꼭 확인할 네 가지</p>
      </div>
      <div className="ch__body">
        <div className="cmp-wrap">
          <table className="cmp">
            <thead>
              <tr>
                <th scope="col">확인할 것</th>
                <th scope="col" className="me">렌탈 소개</th>
                <th scope="col">렌탈몰 창업형</th>
                <th scope="col">직급·후원형</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">시작 비용</th>
                <td className="me">0원</td>
                <td>월 서버비·구축비 안내하는 곳 있음</td>
                <td>가입비 없다는 곳 많음</td>
              </tr>
              <tr>
                <th scope="row">구매·재고</th>
                <td className="me">의무 없음</td>
                <td>무재고 대부분</td>
                <td>직급별 구매 기준 보도 있음</td>
              </tr>
              <tr>
                <th scope="row">모집 수당</th>
                <td className="me">없음</td>
                <td>곳마다 다름</td>
                <td>추천·후원이 수입 중심</td>
              </tr>
              <tr>
                <th scope="row">하는 일</th>
                <td className="me">지인 소개 → 담당자·앱 접수</td>
                <td>렌탈몰 홍보·응대</td>
                <td>판매 + 회원 모집</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="note">
          2026-10-30 웹 조사(모집 페이지 문구·언론 보도)에서 반복해 보인 경향이며 특정 회사를 가리키지 않습니다.
        </p>
      </div>
    </section>
  );
}
