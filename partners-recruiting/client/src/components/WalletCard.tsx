import React, { useState, useMemo, useRef } from "react";
import { motion, useScroll, useTransform, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { computePayout, type PayoutItem } from "../../../shared/referralPayout";
import { DEFAULT_COMMISSION } from "../../../shared/commissionDefaults";
import { trpc } from "@/lib/trpc";

interface WalletCardProps {
  heroCategories?: string[];
  currentAmount?: number;
  onAmountChange?: (amount: number) => void;
}

export function WalletCard({ heroCategories, currentAmount, onAmountChange }: WalletCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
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
      {
        label: "정수기 3대 추천 시",
        items: [{ category: "정수기", units: 3 }],
      },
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

  const [scenarioIdx, setScenarioIdx] = useState(0);
  const activeScenario = scenarios[scenarioIdx] ?? scenarios[0]!;

  const calculatedPayout = useMemo(() => {
    return computePayout(activeScenario.items, commission);
  }, [activeScenario, commission]);

  const displayAmount = currentAmount ?? calculatedPayout?.net ?? 0;

  const handlePrev = () => {
    setScenarioIdx((prev) => (prev > 0 ? prev - 1 : scenarios.length - 1));
  };

  const handleNext = () => {
    setScenarioIdx((prev) => (prev < scenarios.length - 1 ? prev + 1 : 0));
  };

  const caption = `※ 관리자가 등록한 기본 수수료 단가(기준 ${commission.asOf})로 계산한 예시입니다. 실제 지급액은 제품·약정·원천징수(3.3%)·본사 정산에 따라 달라지며 보장되지 않습니다.${commission.isDefault ? " (기본 단가 건당 18만원 기준)" : ""}`;

  return (
    <section
      ref={containerRef}
      className="py-12 px-4 flex flex-col items-center justify-center relative z-20"
      aria-label="예상 수입 지갑"
    >
      <div className="text-xs sm:text-sm font-bold text-[#08304c] mb-2 tracking-tight">
        예시: 이렇게 추천하면
      </div>
      <motion.div
        className="w-full max-w-[420px] aspect-[5/3] rounded-[28px] p-4 relative flex flex-col justify-between shadow-lg select-none"
        style={{
          ...(shouldReduceMotion ? {} : { y: translateY, opacity }),
          background: "linear-gradient(165deg, #e8893a, #c9641d)",
        }}
      >
        <div className="absolute inset-2.5 rounded-[22px] border-[1.5px] border-dashed border-white/35 pointer-events-none" />

        <div className="flex items-center justify-between text-white/90 text-xs px-2 pt-1 z-10">
          <button
            type="button"
            onClick={handlePrev}
            className="p-1 hover:bg-white/10 rounded-full transition-colors"
            aria-label="이전 시나리오"
          >
            <ChevronLeft size={20} />
          </button>
          <span className="font-semibold tracking-wide text-center truncate max-w-[240px]">
            {activeScenario.label}
          </span>
          <button
            type="button"
            onClick={handleNext}
            className="p-1 hover:bg-white/10 rounded-full transition-colors"
            aria-label="다음 시나리오"
          >
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="flex flex-col items-center justify-center my-auto z-10 text-center px-4">
          <div className="flex items-baseline justify-center gap-1.5">
            <span className="text-white text-3xl sm:text-4xl font-extrabold tracking-tight font-display whitespace-nowrap">
              {displayAmount.toLocaleString()}원
            </span>
            <span className="text-white/80 text-[11px] font-medium">기준: {commission.asOf}</span>
          </div>
          <span className="text-white/85 text-xs mt-1 font-medium truncate max-w-[340px]">
            {activeScenario.sublabel
              ? `최대 ${displayAmount.toLocaleString()}원 (${activeScenario.sublabel})`
              : `최대 ${displayAmount.toLocaleString()}원 (${activeScenario.label} 기준 예시)`}
          </span>
        </div>

        <div className="flex justify-center z-10 pb-0.5">
          <div className="w-14 h-3.5 bg-[#e8f1ff] rounded-t-full opacity-90" />
        </div>
      </motion.div>

      <div className="mt-4 flex flex-col items-center gap-1.5 text-center max-w-[420px]">
        <p className="text-[11px] text-[#797979] leading-relaxed">
          {caption}
        </p>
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
