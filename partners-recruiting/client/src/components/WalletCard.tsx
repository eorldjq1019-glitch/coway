import React, { useState, useMemo, useRef, useEffect } from "react";
import { motion, useScroll, useTransform, useReducedMotion, type MotionValue } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { computePayout, type PayoutItem } from "../../../shared/referralPayout";
import { DEFAULT_COMMISSION } from "../../../shared/commissionDefaults";
import { trpc } from "@/lib/trpc";
import { AnimatedNumber } from "./IncomeSimulator";

export interface HeroCardItem {
  category: string;
  imageUrl: string;
  productName?: string;
  categoryLabel?: string;
}

export interface WalletCardProps {
  heroItems?: HeroCardItem[];
  currentAmount?: number;
  sequenceDone?: boolean;
  onSequenceDone?: () => void;
  onScenarioChange?: (items: PayoutItem[]) => void;
  prefersReducedMotion?: boolean;
  onArrive?: (arrivedCount: number, currentSum: number) => void;
  progress?: MotionValue<number>;
}

export function calculateSequenceAmounts(firstScenarioNet: number, count: number = 4): number[] {
  const n = Math.max(1, count);
  const base = Math.floor(firstScenarioNet / n);
  const remainder = firstScenarioNet - base * n;
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? base + remainder : base));
}

export function WalletCard({
  heroItems,
  currentAmount,
  sequenceDone: propSequenceDone,
  onSequenceDone,
  onScenarioChange,
  prefersReducedMotion: propReducedMotion,
  onArrive,
  progress,
}: WalletCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hookReducedMotion = useReducedMotion();
  const shouldReduceMotion = propReducedMotion ?? hookReducedMotion;
  const [internalDone, setInternalDone] = useState(false);
  const [source, setSource] = useState<"scenario" | "simulator">("scenario");
  const [scenarioIdx, setScenarioIdx] = useState(0);

  useEffect(() => {
    if (!progress) return;
    const unsub = progress.on("change", (v) => {
      if (v >= 0.7) {
        setInternalDone(true);
        onSequenceDone?.();
      }
    });
    return () => unsub();
  }, [progress, onSequenceDone]);

  const isDone = Boolean(shouldReduceMotion || propSequenceDone || internalDone);
  const [arrivedCount, setArrivedCount] = useState(isDone ? 4 : 0);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "center center"],
  });

  const translateY = useTransform(scrollYProgress, [0, 1], [40, 0]);
  const opacity = useTransform(scrollYProgress, [0, 1], [0.6, 1]);

  const { data: configData } = trpc.public.config.useQuery();
  const rawCommission = configData?.commission;

  const commission = useMemo(() => {
    if (rawCommission && rawCommission.perUnitKrw != null) {
      return {
        perUnitKrw: rawCommission.perUnitKrw,
        byCategory: rawCommission.byCategory || {},
        withholdingRate: rawCommission.withholdingRate ?? 0.033,
        asOf: rawCommission.asOf || "2026-09",
        selfRentalAllowed: (rawCommission as any).selfRentalAllowed ?? true,
        isDefault: false,
      };
    }
    return DEFAULT_COMMISSION;
  }, [rawCommission]);

  const scenarios = useMemo(() => {
    const list: Array<{ label: string; sublabel?: string; items: PayoutItem[] }> = [
      { label: "정수기 3대 추천 시", items: [{ category: "정수기", units: 3 }] },
      {
        label: "정수기 3대 + 공기청정기 2대 추천 시",
        items: [
          { category: "정수기", units: 3 },
          { category: "공기청정기", units: 2 },
        ],
      },
      {
        label: "월 10대 추천 시",
        items: [
          { category: "정수기", units: 4 },
          { category: "공기청정기", units: 3 },
          { category: "비데", units: 3 },
        ],
      },
    ];
    if (commission.selfRentalAllowed) {
      list.push({
        label: "우리 집 가전 3대부터 바꾸면",
        sublabel: "정수기·공기청정기·비데 각 1대 기준 예시",
        items: [
          { category: "정수기", units: 1 },
          { category: "공기청정기", units: 1 },
          { category: "비데", units: 1 },
        ],
      });
    }
    return list;
  }, [commission.selfRentalAllowed]);

  const activeScenario = scenarios[scenarioIdx] ?? scenarios[0]!;
  const calculatedPayout = useMemo(() => computePayout(activeScenario.items, commission), [activeScenario, commission]);
  const firstScenarioNet = useMemo(() => computePayout(scenarios[0]!.items, commission)?.net ?? 0, [scenarios, commission]);
  const cardAmounts = useMemo(() => calculateSequenceAmounts(firstScenarioNet, 4), [firstScenarioNet]);

  const arrive = (targetStep?: number) => {
    setArrivedCount((prev) => {
      const next = targetStep !== undefined ? targetStep : Math.min(4, prev + 1);
      let sum = 0;
      for (let i = 0; i < next && i < cardAmounts.length; i++) {
        sum += cardAmounts[i] ?? 0;
      }
      onArrive?.(next, sum);
      if (next >= 4) {
        setInternalDone(true);
        onSequenceDone?.();
      }
      return next;
    });
  };

  useEffect(() => {
    if (currentAmount != null) {
      setSource("simulator");
    } else {
      setSource("scenario");
    }
  }, [currentAmount]);

  const arrivedRef = useRef(arrivedCount);
  useEffect(() => {
    arrivedRef.current = arrivedCount;
  }, [arrivedCount]);

  useEffect(() => {
    if (shouldReduceMotion) {
      setInternalDone(true);
      onSequenceDone?.();
      return;
    }
    const unsub = scrollYProgress.on("change", (v) => {
      let target = 0;
      if (v >= 0.60) target = 4;
      else if (v >= 0.48) target = 3;
      else if (v >= 0.36) target = 2;
      else if (v >= 0.24) target = 1;

      if (target > arrivedRef.current) {
        arrive(target);
      }
    });
    return () => unsub();
  }, [scrollYProgress, shouldReduceMotion]);

  // Card fly transforms
  const card0Scale = useTransform(scrollYProgress, [0.1, 0.25], [1, 0.15]);
  const card0Opacity = useTransform(scrollYProgress, [0.1, 0.25], [1, 0]);
  const card0Y = useTransform(scrollYProgress, [0.1, 0.25], [-100, 40]);

  const card1Scale = useTransform(scrollYProgress, [0.22, 0.37], [1, 0.15]);
  const card1Opacity = useTransform(scrollYProgress, [0.22, 0.37], [1, 0]);
  const card1Y = useTransform(scrollYProgress, [0.22, 0.37], [-100, 40]);

  const card2Scale = useTransform(scrollYProgress, [0.34, 0.49], [1, 0.15]);
  const card2Opacity = useTransform(scrollYProgress, [0.34, 0.49], [1, 0]);
  const card2Y = useTransform(scrollYProgress, [0.34, 0.49], [-100, 40]);

  const card3Scale = useTransform(scrollYProgress, [0.46, 0.61], [1, 0.15]);
  const card3Opacity = useTransform(scrollYProgress, [0.46, 0.61], [1, 0]);
  const card3Y = useTransform(scrollYProgress, [0.46, 0.61], [-100, 40]);

  const chip0Opacity = useTransform(scrollYProgress, [0.23, 0.26, 0.34], [0, 1, 0]);
  const chip1Opacity = useTransform(scrollYProgress, [0.35, 0.38, 0.46], [0, 1, 0]);
  const chip2Opacity = useTransform(scrollYProgress, [0.47, 0.50, 0.58], [0, 1, 0]);
  const chip3Opacity = useTransform(scrollYProgress, [0.59, 0.62, 0.70], [0, 1, 0]);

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

  const scenarioAmount = calculatedPayout?.net ?? 0;
  const displayAmount = source === "simulator" && currentAmount != null ? currentAmount : scenarioAmount;

  const accumulatedAmount = useMemo(() => {
    if (isDone) return displayAmount;
    let sum = 0;
    for (let i = 0; i < arrivedCount && i < cardAmounts.length; i++) {
      sum += cardAmounts[i] ?? 0;
    }
    return sum;
  }, [isDone, displayAmount, arrivedCount, cardAmounts]);

  const targetValue = isDone ? displayAmount : accumulatedAmount;

  const animatedProgress = progress ?? scrollYProgress;
  const countUpAmount = useTransform(animatedProgress, [0.45, 0.7], [0, targetValue]);
  const countUpText = useTransform(countUpAmount, (v) => Math.round(v).toLocaleString());
  const slotCardY = useTransform(animatedProgress, [0.6, 0.7], [24, 0]);

  const caption = `※ 관리자가 등록한 기본 수수료 단가(기준 ${commission.asOf})로 계산한 예시입니다. 실제 지급액은 제품·약정·원천징수(3.3%)·본사 정산에 따라 달라지며 보장되지 않습니다.${commission.isDefault ? " (기본 단가 건당 18만원 기준)" : ""}`;

  const defaultHero = [
    "/manus-storage/coway-merit-1.webp",
    "/manus-storage/coway-merit-2.webp",
    "/manus-storage/coway-merit-3.webp",
    "/manus-storage/coway-merit-4.webp",
  ];
  const itemsToFly = heroItems && heroItems.length >= 4 ? heroItems.slice(0, 4) : defaultHero.map((url) => ({ category: "가전", imageUrl: url }));

  return (
    <section
      id="wallet"
      ref={containerRef}
      className="py-12 px-4 flex flex-col items-center justify-center relative z-20"
      aria-label="예상 수입 지갑"
    >
      <div className="text-xs sm:text-sm font-bold text-[#08304c] mb-2 tracking-tight">
        예시: 이렇게 추천하면
      </div>

      {!shouldReduceMotion && !isDone && !progress && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-48 overflow-hidden z-30 flex justify-center">
          <motion.img src={itemsToFly[0]?.imageUrl} alt="" style={{ scale: card0Scale, opacity: card0Opacity, y: card0Y, x: -60 }} className="absolute w-16 h-20 object-contain" />
          <motion.img src={itemsToFly[1]?.imageUrl} alt="" style={{ scale: card1Scale, opacity: card1Opacity, y: card1Y, x: -20 }} className="absolute w-16 h-20 object-contain" />
          <motion.img src={itemsToFly[2]?.imageUrl} alt="" style={{ scale: card2Scale, opacity: card2Opacity, y: card2Y, x: 20 }} className="absolute w-16 h-20 object-contain" />
          <motion.img src={itemsToFly[3]?.imageUrl} alt="" style={{ scale: card3Scale, opacity: card3Opacity, y: card3Y, x: 60 }} className="absolute w-16 h-20 object-contain" />

          <motion.div style={{ opacity: chip0Opacity }} className="absolute bottom-2 left-1/4 px-2 py-0.5 rounded-full bg-[#e8f1ff] text-[#08304c] text-[10px] font-bold shadow-xs border border-[#08304c]/10">+{cardAmounts[0]?.toLocaleString()}원</motion.div>
          <motion.div style={{ opacity: chip1Opacity }} className="absolute bottom-2 left-1/3 px-2 py-0.5 rounded-full bg-[#e8f1ff] text-[#08304c] text-[10px] font-bold shadow-xs border border-[#08304c]/10">+{cardAmounts[1]?.toLocaleString()}원</motion.div>
          <motion.div style={{ opacity: chip2Opacity }} className="absolute bottom-2 right-1/3 px-2 py-0.5 rounded-full bg-[#e8f1ff] text-[#08304c] text-[10px] font-bold shadow-xs border border-[#08304c]/10">+{cardAmounts[2]?.toLocaleString()}원</motion.div>
          <motion.div style={{ opacity: chip3Opacity }} className="absolute bottom-2 right-1/4 px-2 py-0.5 rounded-full bg-[#e8f1ff] text-[#08304c] text-[10px] font-bold shadow-xs border border-[#08304c]/10">+{cardAmounts[3]?.toLocaleString()}원</motion.div>
        </div>
      )}

      <motion.div
        className="w-full max-w-[420px] aspect-[5/3] rounded-[28px] p-4 relative flex flex-col justify-between shadow-[var(--shadow-subtle-3)] select-none [will-change:transform]"
        style={{
          ...(shouldReduceMotion || progress ? {} : { y: translateY, opacity }),
          background: "linear-gradient(165deg, #e8893a, #c9641d)",
        }}
      >
        <div className="absolute inset-2.5 rounded-[22px] border-[1.5px] border-dashed border-white/35 pointer-events-none" />

        <div className="flex items-center justify-between text-white/90 text-xs px-2 pt-1 z-10">
          <button
            type="button"
            onClick={handlePrev}
            disabled={!isDone}
            className="p-1 hover:bg-white/10 rounded-full transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            aria-label="이전 시나리오"
          >
            <ChevronLeft size={20} />
          </button>
          <span className="font-semibold tracking-wide text-center truncate max-w-[240px]">
            {source === "simulator" ? "내 조건으로 계산한 예시" : activeScenario.label}
          </span>
          <button
            type="button"
            onClick={handleNext}
            disabled={!isDone}
            className="p-1 hover:bg-white/10 rounded-full transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            aria-label="다음 시나리오"
          >
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="flex flex-col items-center justify-center my-auto z-10 text-center px-4">
          <div className="flex items-baseline justify-center gap-1.5">
            <span className="text-white text-3xl sm:text-4xl font-extrabold tracking-tight font-display whitespace-nowrap">
              {shouldReduceMotion ? (
                `${targetValue.toLocaleString()}원`
              ) : progress ? (
                <><motion.span>{countUpText}</motion.span>원</>
              ) : (
                <><AnimatedNumber value={targetValue} />원</>
              )}
            </span>
            <span className="text-white/80 text-[11px] font-medium">기준: {commission.asOf}</span>
          </div>
          <span className="text-white/85 text-xs mt-1 font-medium truncate max-w-[340px]">
            {source === "simulator"
              ? `최대 ${targetValue.toLocaleString()}원 (시뮬레이터 입력 기준)`
              : activeScenario.sublabel
              ? `최대 ${targetValue.toLocaleString()}원 (${activeScenario.sublabel})`
              : `최대 ${targetValue.toLocaleString()}원 (${activeScenario.label} 기준 예시)`}
          </span>
        </div>

        <div className="flex justify-center z-10 pb-0.5">
          <motion.div
            style={progress ? { y: slotCardY } : undefined}
            className="w-14 h-3.5 bg-[#e8f1ff] rounded-t-full opacity-90"
          />
        </div>
      </motion.div>

      <div className="mt-4 flex flex-col items-center gap-1.5 text-center max-w-[420px]">
        <p className="text-[11px] text-[#797979] leading-relaxed">{caption}</p>
        <a
          href="#income-simulator"
          className="text-xs font-semibold text-[#08304c] hover:opacity-75 transition-opacity inline-flex items-center gap-1"
        >
          내 조건으로 계산해 보기 ↓
        </a>
      </div>
    </section>
  );
}

export default WalletCard;
