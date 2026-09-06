import React, { useState, useMemo, useEffect, useRef } from "react";
import { motion, useSpring, useTransform } from "framer-motion";
import { computePayout, type PayoutItem } from "../../../shared/referralPayout";
import { trpc } from "@/lib/trpc";
import { getAttribution, getVisitorId } from "@/lib/attribution";

const CATEGORIES = ["정수기", "공기청정기", "비데", "매트리스", "연수기"] as const;

export function AnimatedNumber({ value }: { value: number }) {
  const spring = useSpring(value, { stiffness: 75, damping: 15 });
  const display = useTransform(spring, (current) => Math.round(current).toLocaleString());

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  return <motion.span>{display}</motion.span>;
}

export interface IncomeSimulatorProps {
  onNetChange?: (net: number) => void;
}

export function IncomeSimulator({ onNetChange }: IncomeSimulatorProps) {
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

  const [units, setUnits] = useState<Record<string, number>>({
    정수기: 1, 공기청정기: 1, 비데: 0, 매트리스: 0, 연수기: 0,
  });

  const touchedRef = useRef<boolean>(false);
  const prevNetRef = useRef<number>(0);
  const [delta, setDelta] = useState<number>(0);

  const items: PayoutItem[] = useMemo(
    () => CATEGORIES.map((cat) => ({ category: cat, units: units[cat] ?? 0 })),
    [units]
  );

  const payout = useMemo(() => computePayout(items, rates), [items, rates]);

  useEffect(() => {
    if (!touchedRef.current) {
      if (payout) prevNetRef.current = payout.net;
      return;
    }
    if (payout) {
      const diff = payout.net - prevNetRef.current;
      if (diff > 0) setDelta(diff);
      prevNetRef.current = payout.net;
      if (diff !== 0 && onNetChange) onNetChange(payout.net);
    }
  }, [payout, onNetChange]);

  if (!rates || (rates.perUnitKrw == null && (!rates.byCategory || Object.keys(rates.byCategory).length === 0))) {
    return null;
  }

  const asOf = commission?.asOf || "2026-09";
  const defaultUnitRate = rates.perUnitKrw ?? 50000;
  const net = payout?.net ?? 0;
  const twelveMonthsTotal = net * 12;

  const updateUnits = (cat: string, diff: number) => {
    touchedRef.current = true;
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
    <section id="income-simulator" className="py-14 px-4 max-w-[1168px] mx-auto" aria-label="수입 시뮬레이터">
      <div className="rounded-[24px] bg-white border border-[oklab(0_0_0/0.06)] p-6 sm:p-8 shadow-[var(--shadow-subtle)]">
        <div className="mb-6 p-4 rounded-[16px] bg-[#e8f1ff] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <span className="text-xs font-bold text-[#08304c] block">이번 달 예상 수입 (상세 계산기)</span>
            <span className="text-xs text-[#797979]">실수령액 기준 (3.3% 사업소득세 반영)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold text-[#08304c]">
              <AnimatedNumber value={net} />원
            </span>
            {delta > 0 && (
              <span className="text-xs font-bold text-[#08304c] bg-white/70 px-2 py-0.5 rounded-full">
                +{delta.toLocaleString()}원
              </span>
            )}
          </div>
        </div>

        <div className="wallet-steppers space-y-3">
          {CATEGORIES.map((cat) => {
            const count = units[cat] ?? 0;
            const rate = rates.byCategory?.[cat] ?? defaultUnitRate;
            const lineAmount = count * rate;
            return (
              <div className="flex items-center justify-between py-2 border-b border-[oklab(0_0_0/0.04)]" key={cat}>
                <div>
                  <strong className="text-sm font-semibold text-[#08304c]">{cat}</strong>
                  <small className="text-xs text-[#797979] block">
                    {count}대 × {rate.toLocaleString()}원 = {lineAmount.toLocaleString()}원
                  </small>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateUnits(cat, -1)}
                    disabled={count <= 0}
                    aria-label={`${cat} 대수 감소`}
                    className="w-8 h-8 rounded-full border border-[oklab(0_0_0/0.12)] bg-white text-[#08304c] font-bold disabled:opacity-30 cursor-pointer"
                  >
                    -
                  </button>
                  <span className="w-8 text-center text-xs font-bold text-[#08304c]">{count}대</span>
                  <button
                    type="button"
                    onClick={() => updateUnits(cat, 1)}
                    disabled={count >= 10}
                    aria-label={`${cat} 대수 증가`}
                    className="w-8 h-8 rounded-full border border-[oklab(0_0_0/0.12)] bg-white text-[#08304c] font-bold disabled:opacity-30 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-8 pt-6 border-t border-[oklab(0_0_0/0.06)]">
          <div className="flex justify-between items-center mb-3">
            <span className="text-xs text-[#797979]">12개월 누적 예상 수입</span>
            <strong className="text-sm font-bold text-[#08304c]">
              12개월 누적 {twelveMonthsTotal.toLocaleString()}원
            </strong>
          </div>
          <div className="flex items-end gap-1 h-20" aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => {
              const month = i + 1;
              const heightPct = Math.round((month / 12) * 100);
              return (
                <div className="flex-1 flex flex-col items-center gap-1 h-full justify-end" key={month}>
                  <div className="w-full bg-[#e8f1ff] rounded-t-sm" style={{ height: `${heightPct}%` }} />
                  <span className="text-[10px] text-[#797979]">{month}월</span>
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-[11px] text-[#797979] mt-6 mb-2 leading-relaxed">
          ※ 관리자가 등록한 기본 수수료 단가(기준 {asOf})로 계산한 예시입니다. 실제 지급액은 제품·약정·원천징수(3.3%)·본사 정산에 따라 달라지며 보장되지 않습니다.{(!commission || commission.perUnitKrw == null) ? " (기본 단가 건당 18만원 기준)" : ""}
        </p>

        <div className="text-center mt-4">
          <a
            href="/apply"
            onClick={handleCta}
            className="text-xs sm:text-sm font-bold text-[#08304c] hover:opacity-75 transition-opacity inline-flex items-center gap-1.5 no-underline"
          >
            이 예상 수입으로 파트너스 시작하기 →
          </a>
        </div>
      </div>
    </section>
  );
}

export default IncomeSimulator;
