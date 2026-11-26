import React from "react";
import { LandingText } from "@/components/landing/LandingText";
import { V3_GIFTS, V3_IMG, V3_PRODUCTS } from "./v3Data";

/** 금액·조건 문구는 관리자 랜딩 문구(v3.*)에서 — 기본값은 샘플 문구 그대로 */

export function V3Hero() {
  return (
    <section className="hero" aria-label="코웨이 정수기 렌탈">
      <div className="shot" role="img" aria-label="노을 진 하늘 아래 바위 위에서 빨간 망토를 두른 정수기">
        <div className="copy">
          <LandingText k="v3.hero.kicker" as="p" className="kicker" />
          <LandingText k="v3.hero.title" as="h1" />
          <p className="sub">사은품·렌탈료 할인·제휴카드 혜택까지 한 번에</p>
        </div>
      </div>
      <div className="badges">
        <div><small>상담</small><strong>무료</strong></div>
        <div><small>전국</small><strong>설치·관리</strong></div>
      </div>
      <LandingText k="v3.hero.note" as="p" className="note" />
      <p className="note ai">*위 이미지는 AI 생성형 도구로 제작한 이미지로, 실제 제품과 다릅니다.</p>
    </section>
  );
}

const BENEFITS: [string, string, string[], string][] = [
  ["특별 사은품", "사은품 골라 받기", ["※ 제품별 사은품 상이"], "🎁"],
  ["렌탈료 할인", "최대 12개월 반값", ["※ 모델별로 할인 개월 수 상이", "※ 혜택은 조기 종료될 수 있음"], "🏷️"],
  ["초기비용", "등록비·설치비 면제", ["※ 제품·약정 조건에 따라 상이"], "🧾"],
  ["제휴카드 할인", "월 렌탈료 추가 할인", ["※ 자세한 내용은 각 카드사 확인"], "💳"],
];

export function V3Benefit() {
  return (
    <section className="benefit center">
      <span className="chip white">장팀장렌탈의 혜택은 다릅니다</span>
      <h2 className="sec-title">고객님들께 드리는<br />특별한 혜택!</h2>
      <div className="bcards" style={{ textAlign: "left" }}>
        <div className="bcard">
          <div><small>특별 지원금</small><LandingText k="v3.benefit.amount" as="strong" /><LandingText k="v3.benefit.note" as="p" /></div>
          <span className="em" aria-hidden="true">💵</span>
        </div>
        {BENEFITS.map(([small, strong, notes, em]) => (
          <div className="bcard" key={small}>
            <div><small>{small}</small><strong>{strong}</strong><p>{notes.map((n, i) => <React.Fragment key={n}>{i > 0 && <br />}{n}</React.Fragment>)}</p></div>
            <span className="em" aria-hidden="true">{em}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function V3Products({ onCounsel, onCard }: { onCounsel: () => void; onCard: () => void }) {
  return (
    <section className="products center" id="products">
      <span className="chip blue">카테고리별 베스트 · 정수기</span>
      <h2 className="sec-title">렌탈료 할인 프로모션</h2>
      <div className="pcards" style={{ textAlign: "left" }}>
        {V3_PRODUCTS.map((p) => (
          <div className="pcard" key={p.rank}>
            <div className="l"><span className="rank">{p.rank}</span><img src={`${V3_IMG}/products/${p.img}.webp`} alt={p.name} loading="lazy" /></div>
            <div className="r">
              <span className="tag">{p.tag}</span><h3>{p.name}</h3>
              <div className="hash">{p.hash.map((h) => <span key={h}>#{h}</span>)}</div>
              <dl>
                {p.rows.map(([k, v, c]) => (
                  <React.Fragment key={k}><dt>{k}</dt><dd className={c || ""}>{v}</dd></React.Fragment>
                ))}
                {p.card && <div className="card-price"><span>제휴카드</span><b>{p.card}</b></div>}
              </dl>
            </div>
          </div>
        ))}
      </div>
      <LandingText k="v3.products.asof" as="p" className="asof" />
      <button className="btn dark" type="button" data-ev="cta_products" onClick={onCounsel}>최저가 견적 받기 &nbsp;›</button>
      <button className="btn line" type="button" onClick={onCard}>제휴카드 혜택 보기 &nbsp;›</button>
    </section>
  );
}

export function V3Gifts() {
  return (
    <section className="gifts center">
      <span className="chip white">사은품도 넉넉하게~</span>
      <h2 className="sec-title">렌탈 고객 사은품 안내</h2>
      <p className="lead">렌탈만 해도 혜택이 줄줄~<br />렌탈하고 사은품까지 받아 가세요!</p>
      <div className="steps">
        <div><small>STEP 01</small><strong>렌탈 상담</strong></div>
        <div><small>STEP 02</small><strong>렌탈 신청</strong></div>
        <div><small>STEP 03</small><strong>사은품 선택</strong></div>
      </div>
      <div className="ggrid">
        {V3_GIFTS.map(([f, n]) => (
          <figure key={f}><img src={`${V3_IMG}/gifts/${f}.webp`} alt={n} loading="lazy" /><figcaption>{n}</figcaption></figure>
        ))}
      </div>
      <p className="gnote">※ 사은품은 1가지만 선택 가능합니다.<br />※ 사은품 배송은 순차적으로 진행되며, 구성은 시기에 따라 바뀔 수 있습니다.</p>
    </section>
  );
}

const COMPARE: [string, string[] | null, string[]][] = [
  ["혜택", null, ["단일 청구할인"]],
  ["사은품", ["원하는 사은품", "엄선 제공"], ["조건부 또는", "일부 지급"]],
  ["사후관리", ["코웨이 전문", "관리요원 정기 방문"], ["업체 자체 관리"]],
  ["배송 및 설치", ["코웨이 본사", "직배송·설치"], ["위탁 혼재"]],
];
const lines = (xs: string[]) => xs.map((x, i) => <React.Fragment key={x}>{i > 0 && <br />}{x}</React.Fragment>);

export function V3Compare() {
  return (
    <section className="compare center">
      <span className="chip blue">왜 장팀장렌탈이어야 할까요?</span>
      <h2 className="sec-title"><span>차원이 다른 혜택</span>을<br />경험해 보세요!</h2>
      <div className="ctable">
        <div className="col" aria-hidden="true" />
        <div className="head">장팀장렌탈</div>
        <div className="head2">타사 지점</div>
        {COMPARE.map(([k, us, them]) => (
          <div className="crow" key={k}><span className="k">{k}</span><span className="us">{us ? lines(us) : <LandingText k="v3.compare.us" />}</span><span className="them">{lines(them)}</span></div>
        ))}
      </div>
      <LandingText k="v3.compare.note" as="p" className="cnote" />
    </section>
  );
}
