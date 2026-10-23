import React, { useState, useMemo, useEffect, useRef } from "react";
import { motion, useTransform, useReducedMotion, motionValue, animate, type MotionValue } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { computePayout, type PayoutItem } from "../../../shared/referralPayout";
import { DEFAULT_COMMISSION } from "../../../shared/commissionDefaults";
import { trpc } from "@/lib/trpc";
import { WalletArt } from "./WalletArt";

export interface HeroCardItem {
  category: string;
  imageUrl: string;
  productName?: string;
  categoryLabel?: string;
  kind?: "product" | "photo";
}

export interface WalletCardProps {
  heroItems?: HeroCardItem[]; currentAmount?: number;
  sequenceDone?: boolean; onSequenceDone?: () => void;
  onScenarioChange?: (items: PayoutItem[]) => void;
  prefersReducedMotion?: boolean; progress?: MotionValue<number>;
}

export function calculateSequenceAmounts(firstScenarioNet: number, count: number = 4): number[] {
  const n = Math.max(1, count);
  const base = Math.floor(firstScenarioNet / n);
  const remainder = firstScenarioNet - base * n;
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? base + remainder : base));
}

export function WalletCard({
  heroItems, currentAmount, sequenceDone: propSequenceDone, onSequenceDone,
  onScenarioChange, prefersReducedMotion: propReducedMotion, progress,
}: WalletCardProps) {
  const hookReducedMotion = useReducedMotion();
  const shouldReduceMotion = Boolean(propReducedMotion ?? hookReducedMotion);
  const [internalDone, setInternalDone] = useState(false);
  const [source, setSource] = useState<"scenario" | "simulator">("scenario");
  const [scenarioIdx, setScenarioIdx] = useState(0);

  useEffect(() => {
    if (!progress) return;
    return progress.on("change", (v) => {
      if (v >= 0.78) { setInternalDone(true); onSequenceDone?.(); }
    });
  }, [progress, onSequenceDone]);

  const isDone = Boolean(shouldReduceMotion || propSequenceDone || internalDone);
  const { data: configData } = trpc.public.config.useQuery();
  const rawCommission = configData?.commission;

  const commission = useMemo(() => {
    if (rawCommission && rawCommission.perUnitKrw != null) {
      return {
        perUnitKrw: rawCommission.perUnitKrw,
        byCategory: rawCommission.byCategory || {},
        withholdingRate: rawCommission.withholdingRate ?? 0.033,
        asOf: rawCommission.asOf || undefined,
        selfRentalAllowed: (rawCommission as any).selfRentalAllowed ?? true,
        isDefault: false,
      };
    }
    return { ...DEFAULT_COMMISSION, asOf: undefined };
  }, [rawCommission]);

  const scenarios = useMemo(() => {
    const list: Array<{ label: string; sublabel?: string; items: PayoutItem[] }> = [
      { label: "정수기 3대 추천 시", items: [{ category: "정수기", units: 3 }] },
      { label: "정수기 3대 + 공기청정기 2대 추천 시", items: [{ category: "정수기", units: 3 }, { category: "공기청정기", units: 2 }] },
      { label: "월 10대 추천 시", items: [{ category: "정수기", units: 4 }, { category: "공기청정기", units: 3 }, { category: "비데", units: 3 }] },
    ];
    if (commission.selfRentalAllowed) {
      list.push({
        label: "우리 집 가전 3대부터 바꾸면",
        sublabel: "정수기·공기청정기·비데 각 1대 기준 예시",
        items: [{ category: "정수기", units: 1 }, { category: "공기청정기", units: 1 }, { category: "비데", units: 1 }],
      });
    }
    return list;
  }, [commission.selfRentalAllowed]);

  const activeScenario = scenarios[scenarioIdx] ?? scenarios[0] ?? { label: "", items: [] };
  const calculatedPayout = useMemo(() => computePayout(activeScenario.items, commission), [activeScenario, commission]);
  const scenarioAmount = calculatedPayout?.net ?? 0;
  const targetValue = source === "simulator" && currentAmount != null ? currentAmount : scenarioAmount;

  useEffect(() => {
    if (currentAmount != null) setSource("simulator");
    else setSource("scenario");
  }, [currentAmount]);

  const fallbackProgress = useMemo(() => motionValue(isDone ? 1 : 0), [isDone]);
  const activeProgress = progress ?? fallbackProgress;

  const [displayedAmount, setDisplayedAmount] = useState<number>(targetValue);
  const rolledAmount = useMemo(() => motionValue(targetValue), []);
  const prevTargetRef = useRef(targetValue);

  useEffect(() => {
    const from = prevTargetRef.current;
    const to = targetValue;
    prevTargetRef.current = targetValue;
    if (from === to) return;
    if (!isDone || shouldReduceMotion) {
      rolledAmount.set(to);
      setDisplayedAmount(to);
      return;
    }
    const controls = animate(from, to, {
      duration: 0.6,
      ease: "easeOut",
      onUpdate: (latest) => { rolledAmount.set(latest); setDisplayedAmount(Math.round(latest)); },
    });
    const timer = setTimeout(() => { rolledAmount.set(to); setDisplayedAmount(to); }, 600);
    return () => { controls.stop(); clearTimeout(timer); };
  }, [targetValue, isDone, shouldReduceMotion, rolledAmount]);

  const countUpAmount = useTransform(activeProgress, [0.72, 0.90], [0, targetValue]);
  const countUpText = useTransform(activeProgress, (v) => {
    const p = Number(v);
    if (p < 0.72 && !isDone) return "";
    if (p >= 0.90 || isDone) return `평균 ${targetValue.toLocaleString()}원`;
    return `평균 ${Math.round(countUpAmount.get()).toLocaleString()}원`;
  });

  const handlePrev = () => {
    if (!isDone) return;
    setSource("scenario");
    const nextIdx = scenarioIdx > 0 ? scenarioIdx - 1 : scenarios.length - 1;
    setScenarioIdx(nextIdx);
    onScenarioChange?.(scenarios[nextIdx]?.items ?? []);
  };

  const handleNext = () => {
    if (!isDone) return;
    setSource("scenario");
    const nextIdx = scenarioIdx < scenarios.length - 1 ? scenarioIdx + 1 : 0;
    setScenarioIdx(nextIdx);
    onScenarioChange?.(scenarios[nextIdx]?.items ?? []);
  };

  const hasEvidence = Boolean(commission.asOf && commission.asOf.trim());
  const hasRate = Boolean(hasEvidence && (commission.perUnitKrw != null || (commission.byCategory && Object.keys(commission.byCategory).length > 0)));
  const isUnconfigured = !hasEvidence || (!hasRate && (source !== "simulator" || currentAmount == null));

  const caption = hasRate && hasEvidence
    ? `※ 관리자가 등록한 기본 수수료 단가(기준 ${commission.asOf})로 계산한 평균 예시입니다. 수수료는 약정기간이 길수록, 방문관리(코디)를 선택할수록 높아집니다. 실제 지급액은 제품·약정·관리방식·원천징수(3.3%)·본사 정산에 따라 달라지며 보장되지 않습니다.`
    : "※ 예상 수입은 상담 때 제품별로 안내해 드려요.";

  return (
    <section id="wallet" className="py-8 px-4 flex flex-col items-center justify-center relative z-40 overflow-visible" aria-label="예상 수입 지갑">
      <div className="text-xs sm:text-sm font-bold text-foreground mb-2 tracking-tight">예시: 이렇게 추천하면</div>
      <div className="w-full max-w-[420px] aspect-[1156/973] relative select-none overflow-visible [will-change:transform]">
        <WalletArt prefersReducedMotion={shouldReduceMotion}>
          <div className="absolute top-[3%] inset-x-0 flex items-center justify-between text-foreground text-xs px-3 sm:px-4 pt-1 pointer-events-auto">
            <button type="button" onClick={handlePrev} disabled={!isDone} className="p-1 hover:bg-muted rounded-full transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer" aria-label="이전 시나리오">
              <ChevronLeft size={20} />
            </button>
            <span className="font-semibold tracking-wide text-center truncate max-w-[min(240px,calc(100vw-120px))] px-3 py-1 rounded-full bg-black/20 backdrop-blur-xs">
              {source === "simulator" ? "내 조건으로 계산한 예시" : activeScenario.label}
            </span>
            <button type="button" onClick={handleNext} disabled={!isDone} className="p-1 hover:bg-muted rounded-full transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer" aria-label="다음 시나리오">
              <ChevronRight size={20} />
            </button>
          </div>
          <div data-testid="wallet-amount-text" className="absolute top-[52%] inset-x-0 flex flex-col items-center justify-center text-center px-4 relative z-40" style={{ textShadow: "0 2px 8px rgba(0,0,0,0.35)" }}>
            <div className="flex items-baseline justify-center gap-1.5">
              <span className={`text-foreground font-extrabold tracking-tight font-display whitespace-nowrap ${isUnconfigured ? "text-xs sm:text-sm text-center leading-relaxed font-medium" : "text-3xl sm:text-4xl"}`}>
                {isUnconfigured ? "예상 수입은 상담 때 제품별로 안내해 드려요" : shouldReduceMotion ? `평균 ${targetValue.toLocaleString()}원` : isDone ? `평균 ${displayedAmount.toLocaleString()}원` : <motion.span>{countUpText}</motion.span>}
              </span>
              {!isUnconfigured && hasEvidence && <span className="text-muted-foreground text-[11px] font-medium">기준: {commission.asOf}</span>}
            </div>
            <span className="text-muted-foreground text-xs mt-1 font-medium truncate max-w-[min(340px,calc(100vw-48px))]">
              {isUnconfigured ? "" : source === "simulator" ? `평균 ${targetValue.toLocaleString()}원 (시뮬레이터 입력 기준)` : activeScenario.sublabel ? `평균 ${targetValue.toLocaleString()}원 (${activeScenario.sublabel})` : `평균 ${targetValue.toLocaleString()}원 (${activeScenario.label} 기준 예시)`}
            </span>
          </div>
        </WalletArt>
      </div>
      <div className="mt-4 flex flex-col items-center gap-1.5 text-center max-w-[420px]">
        <p className="text-[11px] text-muted-foreground leading-relaxed">{caption}</p>
        <a
          href="#income-simulator"
          className="mt-2 inline-flex items-center gap-1.5 px-5 min-h-[48px] rounded-full border border-foreground/20 bg-background text-base font-bold text-foreground no-underline active:scale-[.98] transition-transform"
        >
          나는 한 달에 얼마 받을까? 계산해 보기 ↓
        </a>
      </div>
    </section>
  );
}

export default WalletCard;
