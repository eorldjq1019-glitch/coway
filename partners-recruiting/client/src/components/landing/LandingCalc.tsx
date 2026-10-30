import React, { useState, useMemo, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { getAttribution, getVisitorId } from "@/lib/attribution";
import { CATEGORIES } from "../incomeSimulatorCategories";
import {
  CATEGORY_ICONS,
  formatWon,
  formatManWon,
  calculateLandingPayout,
} from "./landingCalc";

export interface LandingCalcProps {
  onInquiry?: () => void;
}

export function LandingCalc({ onInquiry }: LandingCalcProps) {
  const { data } = trpc.public.config.useQuery();
  const { mutate: track } = trpc.public.track.useMutation();
  const attribution = useMemo(() => getAttribution(), []);
  const visitorId = useMemo(() => getVisitorId(), []);

  const commission = data?.commission;
  const rates = useMemo(() => (commission ? {
    perUnitKrw: commission.perUnitKrw,
    byCategory: commission.byCategory,
    withholdingRate: commission.withholdingRate ?? 0.033,
    asOf: commission.asOf,
  } : null), [commission]);

  const [quantities, setQuantities] = useState<Record<string, number>>({ 정수기: 1 });
  const aplRef = useRef<HTMLDivElement>(null);

  const hasRates = Boolean(
    rates && (rates.perUnitKrw != null || (rates.byCategory && Object.keys(rates.byCategory).length > 0))
  );

  const defaultRate = rates?.perUnitKrw ?? null;
  const getRate = (cat: string) => rates?.byCategory?.[cat] ?? defaultRate ?? 0;

  const { net, gross, annual } = useMemo(
    () => calculateLandingPayout(quantities, rates),
    [quantities, rates]
  );

  const bump = (cat: string, delta: number) => {
    setQuantities((prev) => {
      const nextVal = Math.max(0, Math.min(99, (prev[cat] ?? 0) + delta));
      const copy = { ...prev };
      if (nextVal > 0) copy[cat] = nextVal;
      else delete copy[cat];
      return copy;
    });
  };

  const handleCta = () => {
    track({ eventType: "cta_click", path: "/#calc", visitorId, ...attribution });
    if (onInquiry) onInquiry();
  };

  if (!hasRates) return null;

  const pickedCategories = CATEGORIES.filter((c) => (quantities[c] ?? 0) > 0);
  const asOf = commission?.asOf;

  return (
    <section className="ch" id="calc" aria-labelledby="calcTitle">
      <div className="ch__side">
        <div className="ch__ico" aria-hidden="true">🧮</div>
        <h2 className="ch__t" id="calcTitle">내 예상 수입<br /><span className="mark">직접 계산</span>해 보기</h2>
        <p className="ch__d">소개할 가전을 골라 담으면 평균 단가로 계산해요</p>
      </div>
      <div className="ch__body">
        <div className="sum" aria-live="polite">
          <div><b>이번 달 예상 수입</b><small>실수령액 기준 (3.3% 사업소득세 반영)</small></div>
          <strong id="sumNet">{formatWon(net)}원</strong>
          <p className="sum__sub" id="sumSub">세전 {formatWon(gross)}원 · 12개월 누적 {formatWon(annual)}원</p>
        </div>
        <div className="apl-head"><span>가전 골라 담기</span><small aria-hidden="true">← 옆으로 밀어서 더 보기 →</small></div>
        <div className="apl" id="apl" ref={aplRef} role="group" aria-label="가전 골라 담기 — 누르면 1대씩 담겨요">
          {CATEGORIES.map((cat) => {
            const count = quantities[cat] ?? 0;
            const rate = getRate(cat);
            const ico = CATEGORY_ICONS[cat] || "📦";
            return (
              <button
                key={cat}
                type="button"
                className={`apl__i${count > 0 ? " is-on" : ""}`}
                data-add={cat}
                onClick={() => bump(cat, 1)}
                aria-label={`${cat} 1대 담기, 평균 ${formatWon(rate)}원${count > 0 ? `, 지금 ${count}대` : ""}`}
              >
                <span className="apl__ico" aria-hidden="true">{ico}{count > 0 && <b>{count}</b>}</span>
                <span className="apl__n">{cat}</span>
                <small>평균 {formatManWon(rate)}</small>
              </button>
            );
          })}
        </div>
        <ul className="lines" id="lines" aria-label="담은 가전">
          {pickedCategories.length === 0 ? (
            <li className="line line--empty">위에서 가전을 눌러 담아 보세요</li>
          ) : (
            pickedCategories.map((cat) => {
              const count = quantities[cat] ?? 0;
              const rate = getRate(cat);
              const ico = CATEGORY_ICONS[cat] || "📦";
              return (
                <li key={cat} className="line">
                  <div>
                    <b>{ico} {cat}</b>
                    <small>{count}대 × 평균 {formatWon(rate)}원 = {formatWon(count * rate)}원</small>
                  </div>
                  <div className="qty">
                    <button type="button" data-q={cat} data-d="-1" onClick={() => bump(cat, -1)} aria-label={`${cat} 1대 빼기`}>−</button>
                    <span aria-live="polite">{count}대</span>
                    <button type="button" data-q={cat} data-d="1" onClick={() => bump(cat, 1)} aria-label={`${cat} 1대 더하기`}>＋</button>
                  </div>
                </li>
              );
            })
          )}
        </ul>
        <p className="note">
          평균 단가는 관리자가 등록한 기본 수수료 단가{asOf ? `(기준 ${asOf})` : ""}로 계산한 평균 예시입니다. 수수료는 약정기간이 길수록, 방문관리(코디)를 선택할수록 높아지며, 실제 지급액은 제품·약정·관리방식·원천징수(3.3%)·본사 정산에 따라 달라지고 보장되지 않습니다.
        </p>
        <button className="stripe stripe--soft" type="button" data-sheet data-ev="cta_calc" onClick={handleCta}>
          내 제품별 수수료 상담받기<small>문의하기 ›</small>
        </button>
      </div>
    </section>
  );
}
export default LandingCalc;
