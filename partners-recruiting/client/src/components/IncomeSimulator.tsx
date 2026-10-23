import React, { useState, useMemo, useEffect, useRef } from "react";
import { motion, useSpring, useTransform } from "framer-motion";
import { computePayout, type PayoutItem } from "../../../shared/referralPayout";
import { trpc } from "@/lib/trpc";
import { getAttribution, getVisitorId } from "@/lib/attribution";
import { CATEGORIES, DEFAULT_VISIBLE_COUNT } from "./incomeSimulatorCategories";
import { IncomeSimulatorCategoryRow } from "./IncomeSimulatorCategoryRow";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";

const INITIAL_UNITS: Record<string, number> = Object.fromEntries(
  CATEGORIES.map((cat) => [cat, cat === "정수기" || cat === "공기청정기" ? 1 : 0])
);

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

  const [units, setUnits] = useState<Record<string, number>>(INITIAL_UNITS);
  const [expanded, setExpanded] = useState<boolean>(false);

  const touchedRef = useRef<boolean>(false);
  const prevNetRef = useRef<number>(0);
  const [delta, setDelta] = useState<number>(0);

  const handleCta = () => {
    track({
      eventType: "cta_click",
      path: "/#simulator",
      visitorId,
      ...attribution,
    });
  };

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
        <div className="rounded-xl bg-background border border-border p-8 text-center shadow-[var(--shadow-subtle)]">
          <h2 className="text-xl font-bold text-foreground mb-2">예상 활동 수익</h2>
          <p className="text-sm text-muted-foreground mb-4">제품별 수수료는 상담 때 자세히 안내해 드려요.</p>
          <a
            href="/apply"
            onClick={handleCta}
            className="inline-flex items-center justify-center min-h-[44px] px-6 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:opacity-90 transition-opacity"
          >
            상담 신청하기
          </a>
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

  return (
    <section id="income-simulator" className="py-14 px-4 max-w-[1168px] mx-auto" aria-label="수입 시뮬레이터">
      <div className="rounded-xl bg-background border border-border p-6 sm:p-8 shadow-[var(--shadow-subtle)]">
        <div className="mb-6 p-4 rounded-xl bg-muted flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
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
          {CATEGORIES.slice(0, DEFAULT_VISIBLE_COUNT).map((cat) => (
            <IncomeSimulatorCategoryRow
              key={cat}
              category={cat}
              count={units[cat] ?? 0}
              rate={rates.byCategory?.[cat] ?? defaultUnitRate}
              onChange={(diff) => updateUnits(cat, diff)}
            />
          ))}

          <Collapsible open={expanded} onOpenChange={setExpanded}>
            <CollapsibleContent className="space-y-3">
              {CATEGORIES.slice(DEFAULT_VISIBLE_COUNT).map((cat) => (
                <IncomeSimulatorCategoryRow
                  key={cat}
                  category={cat}
                  count={units[cat] ?? 0}
                  rate={rates.byCategory?.[cat] ?? defaultUnitRate}
                  onChange={(diff) => updateUnits(cat, diff)}
                />
              ))}
            </CollapsibleContent>
            <div className="text-center mt-3">
              <CollapsibleTrigger className="text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer py-1.5 px-3 rounded-md hover:bg-muted">
                {expanded ? "접기 ▴" : `나머지 ${CATEGORIES.length - DEFAULT_VISIBLE_COUNT}개 제품군 보기 ▾`}
              </CollapsibleTrigger>
            </div>
          </Collapsible>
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
