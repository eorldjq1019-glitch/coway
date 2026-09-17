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
    return (
      <section id="income-simulator" className="py-14 px-4 max-w-[1168px] mx-auto" aria-label="수입 시뮬레이터">
        <div className="rounded-[24px] bg-background border border-border p-8 text-center shadow-[var(--shadow-subtle)]">
          <h2 className="text-xl font-bold text-foreground mb-2">예상 활동 수익 (평균)</h2>
          <p className="text-sm text-muted-foreground m-0">수수료 단가 설정 후 상세 시뮬레이션 계산기를 이용하실 수 있습니다.</p>
        </div>
      </section>
    );
  }

  const asOf = commission?.asOf;
  const defaultUnitRate = rates.perUnitKrw ?? null;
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
      <div className="rounded-[24px] bg-background border border-border p-6 sm:p-8 shadow-[var(--shadow-subtle)]">
        <div className="mb-6 p-4 rounded-[16px] bg-muted flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <span className="text-xs font-bold text-foreground block">이번 달 예상 수입 (평균 기준 · 상세 계산기)</span>
            <span className="text-xs text-muted-foreground">실수령액 기준 (3.3% 사업소득세 반영)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold text-foreground">
              <AnimatedNumber value={net} />원
            </span>
            {delta > 0 && (
              <span className="text-xs font-bold text-foreground bg-background/70 px-2 py-0.5 rounded-full">
                +{delta.toLocaleString()}원
              </span>
            )}
          </div>
        </div>

        <div className="wallet-steppers space-y-3">
          {CATEGORIES.map((cat) => {
            const count = units[cat] ?? 0;
            const catRate = rates.byCategory?.[cat] ?? defaultUnitRate;
            const isConfigured = catRate != null && catRate > 0;
            const lineAmount = isConfigured ? count * catRate : 0;
            return (
              <div className="flex items-center justify-between py-2 border-b border-[oklab(0_0_0/0.04)]" key={cat}>
                <div>
                  <strong className="text-sm font-semibold text-foreground">{cat}</strong>
                  <small className="text-xs text-muted-foreground block">
                    {isConfigured
                      ? `${count}대 × 평균 ${catRate.toLocaleString()}원 = ${lineAmount.toLocaleString()}원`
                      : "단가 미설정"}
                  </small>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateUnits(cat, -1)}
                    disabled={!isConfigured || count <= 0}
                    aria-label={`${cat} 대수 감소`}
                    className="w-8 h-8 rounded-full border border-border bg-background text-foreground font-bold disabled:opacity-30 cursor-pointer"
                  >
                    -
                  </button>
                  <span className="w-8 text-center text-xs font-bold text-foreground">{count}대</span>
                  <button
                    type="button"
                    onClick={() => updateUnits(cat, 1)}
                    disabled={!isConfigured || count >= 10}
                    aria-label={`${cat} 대수 증가`}
                    className="w-8 h-8 rounded-full border border-border bg-background text-foreground font-bold disabled:opacity-30 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-8 pt-6 border-t border-[oklab(0_0_0/0.06)]">
          <div className="flex justify-between items-center">
            <span className="text-xs text-muted-foreground">12개월 누적 예상 수입 (평균 기준)</span>
            <strong className="text-sm font-bold text-foreground">
              12개월 누적 평균 {twelveMonthsTotal.toLocaleString()}원
            </strong>
          </div>
        </div>

        <p className="text-[11px] text-muted-foreground mt-6 mb-2 leading-relaxed">
          ※ 관리자가 등록한 기본 수수료 단가{asOf ? `(기준 ${asOf})` : ""}로 계산한 평균 예시입니다. 수수료는 약정기간이 길수록, 방문관리(코디)를 선택할수록 높아집니다. 실제 지급액은 제품·약정·관리방식·원천징수(3.3%)·본사 정산에 따라 달라지며 보장되지 않습니다.
        </p>

        <div className="text-center mt-4">
          <a
            href="/apply"
            onClick={handleCta}
            className="text-xs sm:text-sm font-bold text-foreground hover:opacity-75 transition-opacity inline-flex items-center gap-1.5 no-underline"
          >
            이 예상 수입으로 공식대리점 시작하기 →
          </a>
        </div>
      </div>
    </section>
  );
}

export default IncomeSimulator;
