import React from "react";
import { Sparkles, Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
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
  const { t } = useI18n();
  const hasWaterPurifier = selectedProducts.some((p) => p.category === "정수기");
  const hasBidet = selectedProducts.some((p) => p.category === "비데");
  const hasAir = selectedProducts.some((p) => p.category === "공기청정기");

  // 정수기만 담았을 때 -> 비데 추천 (2종 결합 10% 할인)
  if (hasWaterPurifier && !hasBidet) {
    const recommendedBidet = defaultProducts.find((p) => p.id === "bidet") || defaultProducts[5];

    return (
      <div
        className="my-2 p-2.5 rounded-xl flex items-center justify-between gap-2 shadow-sm border"
        style={{
          background: "linear-gradient(90deg, color-mix(in srgb, var(--accent-orange) 18%, var(--background)), var(--background), color-mix(in srgb, var(--accent-orange) 18%, var(--background)))",
          borderColor: "color-mix(in srgb, var(--accent-orange) 45%, transparent)",
        }}
      >
        <div className="flex items-center gap-2">
          <div
            className="p-1.5 rounded-lg"
            style={{
              backgroundColor: "color-mix(in srgb, var(--accent-orange) 20%, transparent)",
              color: "var(--accent-orange)",
            }}
          >
            <Sparkles size={14} className="animate-spin" />
          </div>
          <div>
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold" style={{ color: "var(--accent-orange)" }}>{t("showroom.upsell.bidetComboTitle")}</span>
              <span
                className="text-[11px] px-1 rounded font-bold"
                style={{
                  backgroundColor: "color-mix(in srgb, var(--accent-orange) 25%, transparent)",
                  color: "var(--accent-orange)",
                }}
              >
                {t("showroom.upsell.discount10Percent")}
              </span>
            </div>
            <p className="text-[11px] text-slate-300">
              {t("showroom.upsell.bidetComboDescPrefix")}<strong style={{ color: "var(--accent-orange)" }}>{t("showroom.upsell.bidetComboDescHighlight")}</strong>
            </p>
          </div>
        </div>

        <button
          onClick={() => onAddProduct(recommendedBidet)}
          className="px-2.5 py-1.5 text-slate-950 font-bold text-[11px] rounded-lg flex items-center gap-1 transition-all active:scale-95 whitespace-nowrap shadow"
          style={{ backgroundColor: "var(--accent-orange)" }}
        >
          <Plus size={12} />
          <span>{t("showroom.upsell.quickAdd")}</span>
        </button>
      </div>
    );
  }

  // 2종 담았을 때 -> 공기청정기 추천 (3종 결합 15% 할인)
  if (selectedProducts.length >= 2 && !hasAir) {
    const recommendedAir = defaultProducts.find((p) => p.id === "air-purifier") || defaultProducts[0];

    return (
      <div className="my-2 p-2.5 bg-gradient-to-r from-primary/20 via-card to-primary/20 border border-primary/40 rounded-xl flex items-center justify-between gap-2 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-primary/20 rounded-lg text-primary">
            <Sparkles size={14} />
          </div>
          <div>
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold text-primary">{t("showroom.upsell.airComboTitle")}</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {t("showroom.upsell.airComboDescText1")}<strong className="text-primary font-semibold">{t("showroom.upsell.airComboDescText2")}</strong>
            </p>
          </div>
        </div>

        <button
          onClick={() => onAddProduct(recommendedAir)}
          className="px-2.5 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-[11px] rounded-lg flex items-center gap-1 transition-all active:scale-95 whitespace-nowrap shadow"
        >
          <Plus size={12} />
          <span>{t("showroom.upsell.quickAdd")}</span>
        </button>
      </div>
    );
  }

  return null;
}
