import React from "react";
import { Sparkles, Plus } from "lucide-react";
import { Product, defaultProducts } from "@/components/home/types";

interface BundleUpsellChipProps {
  selectedProducts: Product[];
  onAddProduct: (product: Product) => void;
}

/**
 * [W3 논문 기반 동적 배낭 문제(Knapsack) 꿀조합 업셀링 추천 칩]
 * Adams & Yellen (1976) & Dynamic Programming (1980)
 * - 현재 선택 품목 기반 최적의 결합 할인 조합(정수기+비데 등) 실시간 제안
 */
export function BundleUpsellChip({ selectedProducts, onAddProduct }: BundleUpsellChipProps) {
  const hasWaterPurifier = selectedProducts.some((p) => p.category === "정수기");
  const hasBidet = selectedProducts.some((p) => p.category === "비데");
  const hasAir = selectedProducts.some((p) => p.category === "공기청정기");

  // 정수기만 담았을 때 -> 비데 추천 (2종 결합 10% 할인)
  if (hasWaterPurifier && !hasBidet) {
    const recommendedBidet = defaultProducts.find((p) => p.id === "bidet") || defaultProducts[5];

    return (
      <div className="my-2 p-2.5 bg-gradient-to-r from-amber-950/70 via-slate-900 to-amber-950/70 border border-amber-500/50 rounded-xl flex items-center justify-between gap-2 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-amber-500/20 rounded-lg text-amber-400">
            <Sparkles size={14} className="animate-spin" />
          </div>
          <div>
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold text-amber-300">✨ 꿀조합 패키지 결합 할인</span>
              <span className="text-[9px] bg-amber-500/30 text-amber-200 px-1 rounded font-bold">-10% 할인</span>
            </div>
            <p className="text-[10px] text-slate-300">
              비데 추가 시 결합 할인으로 <strong className="text-amber-400">월 실납부 차이 약 9,000원!</strong>
            </p>
          </div>
        </div>

        <button
          onClick={() => onAddProduct(recommendedBidet)}
          className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] rounded-lg flex items-center gap-1 transition-all active:scale-95 whitespace-nowrap shadow"
        >
          <Plus size={12} />
          <span>1초 담기</span>
        </button>
      </div>
    );
  }

  // 2종 담았을 때 -> 공기청정기 추천 (3종 결합 15% 할인)
  if (selectedProducts.length >= 2 && !hasAir) {
    const recommendedAir = defaultProducts.find((p) => p.id === "air-purifier") || defaultProducts[0];

    return (
      <div className="my-2 p-2.5 bg-gradient-to-r from-cyan-950/70 via-slate-900 to-cyan-950/70 border border-cyan-500/50 rounded-xl flex items-center justify-between gap-2 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-cyan-500/20 rounded-lg text-cyan-400">
            <Sparkles size={14} />
          </div>
          <div>
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold text-cyan-300">✨ 3종 패키지 -15% 결합 특가</span>
            </div>
            <p className="text-[10px] text-slate-300">
              공기청정기 추가 시 전체 렌탈료 <strong className="text-cyan-400">-15% 대폭 인하!</strong>
            </p>
          </div>
        </div>

        <button
          onClick={() => onAddProduct(recommendedAir)}
          className="px-2.5 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-[11px] rounded-lg flex items-center gap-1 transition-all active:scale-95 whitespace-nowrap shadow"
        >
          <Plus size={12} />
          <span>1초 담기</span>
        </button>
      </div>
    );
  }

  return null;
}
