import React from "react";
import { useV2Rates, manWon, won } from "./useV2Rates";

/** /v2 히어로 — 하늘 배경 + 기울어진 금액 상자. 금액은 관리자 정수기 단가의 실수령(없으면 문구만) */
export function V2Hero() {
  const rates = useV2Rates();
  const net = rates.net("정수기");
  const gross = rates.gross("정수기");
  const pct = Math.round(rates.withholdingRate * 1000) / 10;

  return (
    <section className="v2-hero" id="top">
      <span className="v2-hero__brand">가전렌탈 세컨드잡 · 코웨이 공식대리점</span>
      {net != null && gross != null ? (
        <>
          <p className="v2-hero__t1">정수기 <u>1대</u> 소개하면</p>
          <p className="v2-hero__t2">평균 <span className="v2-hero__price">{manWon(net)}</span></p>
          <p className="v2-hero__t3">퇴근 후 지인 소개 한 번이 <b>한 달 부수입</b>이 돼요</p>
          <p className="v2-hero__fn">
            *정수기 기본 수수료 {won(gross)}에서 {pct}% 뺀 실수령 {won(net)}
            {rates.asOf ? ` · 기준 ${rates.asOf}` : ""} · 기본 수수료 예시이며 실제 지급액은 보장되지 않아요
          </p>
        </>
      ) : (
        <>
          <p className="v2-hero__t1">약정 끝난 정수기,</p>
          <p className="v2-hero__t2"><span className="v2-hero__price v2-hero__price--text">소개만 해도</span> 수수료.</p>
          <p className="v2-hero__t3">퇴근 후 지인 소개 한 번이 <b>한 달 부수입</b>이 돼요</p>
        </>
      )}
      <div className="v2-hero__img">
        <img src="/landing/hero-person.webp" alt="장팀장 — 렌탈 상담 팀장" width="739" height="1500" />
        <span className="v2-hero__chip v2-hero__chip--l">💸 계약 확정 다음 달<br /><b>말일 입금</b></span>
        <span className="v2-hero__chip v2-hero__chip--r">🙅 모집 수당 0<br /><b>다단계 아님</b></span>
      </div>
      <div className="v2-hero__badges">
        <div><b>₩0</b><span>가입비·교육비</span></div>
        <div><b>NO</b><span>출퇴근·의무 실적</span></div>
        <div><b>3.3%</b><span>사업소득 처리</span></div>
      </div>
    </section>
  );
}
export default V2Hero;
