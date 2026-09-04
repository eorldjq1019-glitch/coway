import React, { useState, useMemo, useEffect, useRef } from "react";
import { motion, useSpring, useTransform } from "framer-motion";
import { computePayout, type PayoutItem } from "../../../shared/referralPayout";
import { trpc } from "@/lib/trpc";
import { getAttribution, getVisitorId } from "@/lib/attribution";

const CATEGORIES = ["정수기", "공기청정기", "비데", "매트리스", "연수기"] as const;

function AnimatedNumber({ value }: { value: number }) {
  const spring = useSpring(value, { stiffness: 75, damping: 15 });
  const display = useTransform(spring, (current) => Math.round(current).toLocaleString());

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  return <motion.span>{display}</motion.span>;
}

export function IncomeSimulator() {
  const { data } = trpc.public.config.useQuery();
  const { mutate: track } = trpc.public.track.useMutation();
  const attribution = useMemo(() => getAttribution(), []);
  const visitorId = useMemo(() => getVisitorId(), []);

  const commission = data?.commission;
  const rates = commission
    ? {
        perUnitKrw: commission.perUnitKrw,
        byCategory: commission.byCategory,
        withholdingRate: commission.withholdingRate ?? 0.033,
        asOf: commission.asOf,
      }
    : null;

  const [units, setUnits] = useState<Record<string, number>>({
    정수기: 1,
    공기청정기: 1,
    비데: 0,
    매트리스: 0,
    연수기: 0,
  });

  const prevNetRef = useRef<number>(0);
  const [delta, setDelta] = useState<number>(0);

  const items: PayoutItem[] = useMemo(
    () => CATEGORIES.map((cat) => ({ category: cat, units: units[cat] ?? 0 })),
    [units]
  );

  const payout = useMemo(() => computePayout(items, rates), [items, rates]);

  useEffect(() => {
    if (payout) {
      const diff = payout.net - prevNetRef.current;
      if (diff > 0) setDelta(diff);
      prevNetRef.current = payout.net;
    }
  }, [payout]);

  if (!rates || (rates.perUnitKrw == null && (!rates.byCategory || Object.keys(rates.byCategory).length === 0))) {
    return null;
  }

  const asOf = commission?.asOf || "2026-09";
  const defaultUnitRate = rates.perUnitKrw ?? 50000;
  const net = payout?.net ?? 0;
  const twelveMonthsTotal = net * 12;

  const updateUnits = (cat: string, diff: number) => {
    setUnits((prev) => {
      const current = prev[cat] ?? 0;
      const next = Math.max(0, Math.min(10, current + diff));
      return { ...prev, [cat]: next };
    });
  };

  const handleCta = () => {
    track({
      eventType: "cta_click",
      path: "/#simulator",
      visitorId,
      ...attribution,
    });
  };

  return (
    <section className="income-simulator-section" aria-label="수입 시뮬레이터">
      <div className="wallet-card">
        <div className="wallet-header">
          <span className="wallet-eyebrow">이번 달 예상 수입</span>
          <div className="wallet-balance-row">
            <span className="wallet-amount">
              <AnimatedNumber value={net} />원
            </span>
            {delta > 0 && <span className="wallet-badge">+{delta.toLocaleString()}원 이번 달</span>}
          </div>
          <p className="wallet-subtext">실수령액 기준 (3.3% 사업소득세 반영)</p>
        </div>

        <div className="wallet-steppers">
          {CATEGORIES.map((cat) => {
            const count = units[cat] ?? 0;
            const rate = rates.byCategory?.[cat] ?? defaultUnitRate;
            const lineAmount = count * rate;
            return (
              <div className="stepper-row" key={cat}>
                <div className="stepper-label-wrap">
                  <strong>{cat}</strong>
                  <small>{count}대 × {rate.toLocaleString()}원 = {lineAmount.toLocaleString()}원</small>
                </div>
                <div className="stepper-controls">
                  <button type="button" onClick={() => updateUnits(cat, -1)} disabled={count <= 0} aria-label={`${cat} 대수 감소`}>-</button>
                  <span className="stepper-count">{count}대</span>
                  <button type="button" onClick={() => updateUnits(cat, 1)} disabled={count >= 10} aria-label={`${cat} 대수 증가`}>+</button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="wallet-chart-section">
          <div className="wallet-chart-header">
            <span>12개월 누적 예상 수입</span>
            <strong>12개월 누적 {twelveMonthsTotal.toLocaleString()}원</strong>
          </div>
          <div className="chart-bars" aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => {
              const month = i + 1;
              const heightPct = Math.round((month / 12) * 100);
              return (
                <div className="bar-col" key={month}>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ height: `${heightPct}%` }} />
                  </div>
                  <span className="bar-label">{month}월</span>
                </div>
              );
            })}
          </div>
        </div>

        <p className="simulator-disclaimer">
          ※ 본 시뮬레이션은 기본 수수료 기준 예시이며, 실제 지급액은 제품군, 렌탈 약정 조건 및 원천징수(3.3%)에 따라 달라질 수 있습니다. (기준: {asOf})
        </p>

        <a href="/apply" onClick={handleCta} className="simulator-cta-btn">
          이 예상 수입으로 파트너스 시작하기
        </a>
      </div>
    </section>
  );
}

export default IncomeSimulator;
