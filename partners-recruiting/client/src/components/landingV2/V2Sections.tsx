import React from "react";
import { V2_BENEFITS, V2_COMPARE, V2_ITEMS, V2_PRODUCTS, V2_STEPS } from "./v2Content";
import { useV2Rates, won } from "./useV2Rates";

export function V2What() {
  return (
    <section className="v2-sec" id="what">
      <p className="v2-eyebrow">렌탈 소개 부업이란?</p>
      <h2>영업 말고, 소개만 해요</h2>
      <p className="v2-lead">시작 전에 제일 많이 묻는 네 가지부터.</p>
      <ol className="v2-ql">
        {V2_BENEFITS.map((b) => (
          <li key={b.k}>
            <span className="v2-ql__ico" aria-hidden="true">{b.ico}</span>
            <div>
              <div className="v2-ql__k">{b.k}</div>
              <div className="v2-ql__v">{b.v}</div>
              <p className="v2-ql__n">{b.n}<span className="v2-ql__src">{b.src}</span></p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function V2Steps() {
  return (
    <section className="v2-sec" id="steps">
      <p className="v2-eyebrow">문의부터 첫 입금까지</p>
      <h2>문의 한 번이면<br />담당자가 끝까지</h2>
      <ol className="v2-tl">
        {V2_STEPS.map(([t, d], i) => (
          <li key={t}>
            <span className="v2-tl__n">{i + 1}</span>
            <div><p className="v2-tl__t">{t}</p><p className="v2-tl__d">{d}</p></div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function V2Products() {
  const rates = useV2Rates();
  const pct = Math.round(rates.withholdingRate * 1000) / 10;
  return (
    <section className="v2-sec" id="price">
      <p className="v2-eyebrow">1건 소개하면 얼마?</p>
      <h2>제품별 평균 수수료</h2>
      <p className="v2-lead">소개한 고객이 렌탈 계약을 하면 받는 1건 기준이에요.</p>
      <div className="v2-pc">
        {V2_PRODUCTS.map((p) => {
          const g = rates.gross(p.name);
          const n = rates.net(p.name);
          return (
            <article className="v2-pc__c" key={p.name}>
              {"tag" in p && p.tag ? <span className="v2-pc__tag">{p.tag}</span> : null}
              <div className="v2-pc__img"><img src={p.img} alt={p.name} width="400" height="400" loading="lazy" /></div>
              <div className="v2-pc__body">
                <h3 className="v2-pc__name">{p.name}</h3>
                {g != null && n != null ? (
                  <>
                    <div className="v2-pc__row"><span>평균 (세전)</span><span>{won(g)}</span></div>
                    <div className="v2-pc__row"><span>{pct}% 공제</span><span>−{won(g - n)}</span></div>
                    <div className="v2-pc__net"><small>1건 실수령</small><b>{won(n)}</b></div>
                  </>
                ) : (
                  <div className="v2-pc__net"><small>1건 수수료</small><b className="v2-pc__ask">상담 때 안내</b></div>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <p className="v2-note">
        ※ 관리자가 등록한 기본 수수료 단가{rates.asOf ? `(기준 ${rates.asOf})` : ""}로 계산한 예시입니다. 실제 지급액은 제품·약정·관리방식·원천징수(3.3%)·본사 정산에 따라 달라지고 보장되지 않습니다.
      </p>
    </section>
  );
}

export function V2Items() {
  return (
    <section className="v2-sec">
      <p className="v2-eyebrow">주변에 필요한 집, 하나쯤 있죠</p>
      <h2>소개할 수 있는<br />코웨이 제품 15가지</h2>
      <div className="v2-gf">
        {V2_ITEMS.map(([ico, name, hot]) => (
          <div className={`v2-gf__i${hot ? " is-hot" : ""}`} key={name}><span aria-hidden="true">{ico}</span>{name}</div>
        ))}
      </div>
      <p className="v2-note">제품별 수수료는 상담 때 안내</p>
    </section>
  );
}

export function V2Compare() {
  return (
    <section className="v2-sec" id="compare">
      <p className="v2-eyebrow">다른 부업 모집과 무엇이 다른가요</p>
      <h2>시작 전 꼭 확인할 네 가지</h2>
      <div className="v2-cmp-wrap">
        <table className="v2-cmp">
          <thead><tr><th>확인할 것</th>{V2_COMPARE.cols.map((c, i) => <th key={c} className={i === 0 ? "me" : undefined}>{c}</th>)}</tr></thead>
          <tbody>
            {V2_COMPARE.rows.map(([k, ...v]) => (
              <tr key={k}><th>{k}</th>{v.map((x, i) => <td key={x} className={i === 0 ? "me" : undefined}>{x}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="v2-note">2026-10-30 웹 조사(모집 페이지 문구·언론 보도)에서 반복해 보인 경향이며 특정 회사를 가리키지 않습니다.</p>
    </section>
  );
}
