import React from "react";
import { LandingText } from "./LandingText";

export function LandingWhat() {
  return (
    <>
      {/* 1. 하는 일 */}
      <section className="ch" id="what" aria-labelledby="whatTitle">
        <div className="ch__side">
          <div className="ch__ico" aria-hidden="true">💧</div>
          <h2 className="ch__t" id="whatTitle">
            <LandingText k="what.title" />
          </h2>
          <p className="ch__d"><LandingText k="what.desc" /></p>
        </div>
        <div className="ch__body">
          <div className="mc">
            <div className="row3">
              <div>
                <i aria-hidden="true">🪙</i>
                <span>
                  <h3><LandingText k="what.card1.title" /></h3>
                  <p><LandingText k="what.card1.desc" /></p>
                  <small><LandingText k="what.card1.src" /></small>
                </span>
              </div>
              <div>
                <i aria-hidden="true">📱</i>
                <span>
                  <h3><LandingText k="what.card2.title" /></h3>
                  <p><LandingText k="what.card2.desc" /></p>
                  <small><LandingText k="what.card2.src" /></small>
                </span>
              </div>
              <div>
                <i aria-hidden="true">🙅</i>
                <span>
                  <h3><LandingText k="what.card3.title" /></h3>
                  <p><LandingText k="what.card3.desc" /></p>
                  <small><LandingText k="what.card3.src" /></small>
                </span>
              </div>
            </div>
          </div>
          <div className="mc mc--soft">
            <table className="kv">
              <tbody>
                <tr>
                  <th scope="row"><LandingText k="what.table.eligibility.label" /></th>
                  <td><LandingText k="what.table.eligibility.val" /></td>
                </tr>
                <tr>
                  <th scope="row"><LandingText k="what.table.payout.label" /></th>
                  <td><LandingText k="what.table.payout.val" /></td>
                </tr>
                <tr>
                  <th scope="row"><LandingText k="what.table.tax.label" /></th>
                  <td><LandingText k="what.table.tax.val" /></td>
                </tr>
                <tr>
                  <th scope="row"><LandingText k="what.table.cost.label" /></th>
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
            <LandingText k="products.title" />
          </h2>
          <p className="ch__d"><LandingText k="products.desc" /></p>
        </div>
        <div className="ch__body">
          <div className="tiles" role="list">
            <div className="tile" role="listitem"><b className="tip"><LandingText k="products.tip" /></b><i aria-hidden="true">💧</i>정수기</div>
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
          <p className="note"><LandingText k="products.note" /></p>
        </div>
      </section>
    </>
  );
}
