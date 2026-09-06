import React, { useState, useMemo, useEffect } from "react";
import { motion, useTransform, useReducedMotion, motionValue, type MotionValue } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { computePayout, type PayoutItem } from "../../../shared/referralPayout";
import { DEFAULT_COMMISSION } from "../../../shared/commissionDefaults";
import { trpc } from "@/lib/trpc";
import { WalletArt, WALLET_SLOT_TOP, WALLET_CARD_HEIGHT } from "./WalletArt";

export interface HeroCardItem {
  category: string;
  imageUrl: string;
  productName?: string;
  categoryLabel?: string;
  kind?: "product" | "photo";
}

export interface WalletCardProps {
  heroItems?: HeroCardItem[];
  currentAmount?: number;
  sequenceDone?: boolean;
  onSequenceDone?: () => void;
  onScenarioChange?: (items: PayoutItem[]) => void;
  prefersReducedMotion?: boolean;
  progress?: MotionValue<number>;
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

  const activeScenario = scenarios[scenarioIdx] ?? scenarios[0]!;
  const calculatedPayout = useMemo(() => computePayout(activeScenario.items, commission), [activeScenario, commission]);
  const scenarioAmount = calculatedPayout?.net ?? 0;
  const targetValue = source === "simulator" && currentAmount != null ? currentAmount : scenarioAmount;

  useEffect(() => {
    if (currentAmount != null) setSource("simulator");
    else setSource("scenario");
  }, [currentAmount]);

  const fallbackProgress = useMemo(() => motionValue(isDone ? 1 : 0), [isDone]);
  const activeProgress = progress ?? fallbackProgress;

  const peekHeight = WALLET_CARD_HEIGHT * 0.4;
  const slotCardY = useTransform(activeProgress, [0.68, 0.78], [WALLET_SLOT_TOP - peekHeight, WALLET_SLOT_TOP]);
  const slotCardOpacity = useTransform(activeProgress, [0.68, 0.78], [0, 1]);
  const countUpAmount = useTransform(activeProgress, [0.72, 0.90], [0, targetValue]);
  const countUpText = useTransform(activeProgress, (v) => {
    if (v < 0.72 && !isDone) return "";
    if (v >= 0.90 || isDone) return `${targetValue.toLocaleString()}원`;
    return `${Math.round(countUpAmount.get()).toLocaleString()}원`;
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

  const caption = `※ 관리자가 등록한 기본 수수료 단가(기준 ${commission.asOf})로 계산한 예시입니다. 실제 지급액은 제품·약정·원천징수(3.3%)·본사 정산에 따라 달라지며 보장되지 않습니다.${commission.isDefault ? " (기본 단가 건당 18만원 기준)" : ""}`;

  return (
    <section id="wallet" className="py-8 px-4 flex flex-col items-center justify-center relative z-40" aria-label="예상 수입 지갑">
      <div className="text-xs sm:text-sm font-bold text-[#08304c] mb-2 tracking-tight">예시: 이렇게 추천하면</div>
      <div className="w-full max-w-[420px] aspect-[640/420] relative select-none [will-change:transform]">
        <WalletArt slotCardY={slotCardY} slotCardOpacity={slotCardOpacity} cardImageUrl={heroItems?.[0]?.imageUrl} prefersReducedMotion={shouldReduceMotion} />
        <div className="absolute inset-0 flex flex-col justify-between p-4 sm:p-5 pointer-events-none z-10">
          <div className="flex items-center justify-between text-white/90 text-xs px-2 pt-1 pointer-events-auto" style={{ marginTop: "12px" }}>
            <button type="button" onClick={handlePrev} disabled={!isDone} className="p-1 hover:bg-white/10 rounded-full transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer" aria-label="이전 시나리오">
              <ChevronLeft size={20} />
            </button>
            <span className="font-semibold tracking-wide text-center truncate max-w-[240px] px-3 py-1 rounded-full bg-black/20 backdrop-blur-xs">
              {source === "simulator" ? "내 조건으로 계산한 예시" : activeScenario.label}
            </span>
            <button type="button" onClick={handleNext} disabled={!isDone} className="p-1 hover:bg-white/10 rounded-full transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer" aria-label="다음 시나리오">
              <ChevronRight size={20} />
            </button>
          </div>
          <div className="flex flex-col items-center justify-center my-auto text-center px-4 relative z-20" style={{ textShadow: "0 2px 8px rgba(0,0,0,0.25)" }}>
            <div className="flex items-baseline justify-center gap-1.5">
              <span className="text-white text-3xl sm:text-4xl font-extrabold tracking-tight font-display whitespace-nowrap">
                {shouldReduceMotion ? `${targetValue.toLocaleString()}원` : <motion.span>{countUpText}</motion.span>}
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
          <div className="h-4" />
        </div>
      </div>
      <div className="mt-4 flex flex-col items-center gap-1.5 text-center max-w-[420px]">
        <p className="text-[11px] text-[#797979] leading-relaxed">{caption}</p>
        <a href="#income-simulator" className="text-xs font-semibold text-[#08304c] hover:opacity-75 transition-opacity inline-flex items-center gap-1">
          내 조건으로 계산해 보기 ↓
        </a>
      </div>
    </section>
  );
}

export default WalletCard;
