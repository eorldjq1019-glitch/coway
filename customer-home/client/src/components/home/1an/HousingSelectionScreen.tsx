import React, { useState } from "react";
import { Check, PawPrint } from "lucide-react";
import { CareModeSelectionWidget, CareMode } from "../CareModeSelectionWidget";
import { LanguageSelector } from "../common/LanguageSelector";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useI18n } from "@/lib/i18n/useI18n";
import { useHomeProducts } from "@/hooks/useHomeProducts";
import { pickProductImage } from "@/lib/randomProductImage";
import { imageUrl } from "@/lib/productImageUrl";
import { toDisplayName } from "../../../../../shared/productImageSlug";
import sceneAssets from "@shared/sceneAssets.generated.json";
import "./HousingSelectionScreen.css";

export type HousingTypeId = "studio" | "tworoom" | "apt84";

export interface HousingPlanOption {
  id: HousingTypeId;
  badgeType: "cyan" | "blue" | "emerald";
  image: string;
  featureCount: number;
  repCategory: string;
}

function getSlide3Image(id: HousingTypeId, fallback: string): string {
  const keyBase = id === "studio" ? "studio" : id === "tworoom" ? "tworoom" : "84a";
  const emptyJpg = `slide3_${keyBase}_empty.jpg`;
  const emptyWebp = `slide3_${keyBase}_empty.webp`;
  const available: string[] = (sceneAssets as any).emptyAssets || [];
  if (available.includes(emptyJpg) || available.includes(emptyWebp)) {
    return `/assets/${available.includes(emptyWebp) ? emptyWebp : emptyJpg}`;
  }
  return fallback;
}

export const HOUSING_OPTIONS: HousingPlanOption[] = [
  { id: "studio", badgeType: "cyan", image: getSlide3Image("studio", "/assets/slide3_studio.jpg"), featureCount: 2, repCategory: "purifier" },
  { id: "tworoom", badgeType: "blue", image: getSlide3Image("tworoom", "/assets/slide3_tworoom.jpg"), featureCount: 2, repCategory: "air" },
  { id: "apt84", badgeType: "emerald", image: getSlide3Image("apt84", "/assets/slide3_84a.jpg"), featureCount: 2, repCategory: "massage" },
];

interface HousingSelectionScreenProps {
  onSelect: (typeId: HousingTypeId) => void;
  selectedId?: HousingTypeId;
}

export function HousingSelectionScreen({ onSelect, selectedId = "apt84" }: HousingSelectionScreenProps) {
  const [hasPet, setHasPet] = useState(false);
  const [careMode, setCareMode] = useState<CareMode>(selectedId === "studio" ? "self" : "visit");

  const { t } = useI18n();
  const { products = [], status } = useHomeProducts();
  const isError = status === "error";
  const activeCount = products.filter((p: any) => p.status !== "discontinued").length;

  return (
    <div className="housing-selection-screen">
      {isError && (
        <div role="status" className="py-2 px-4 mb-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-center text-xs font-semibold text-amber-300">
          {t("showroom.housing.degradedBanner")}
        </div>
      )}
      <header className="housing-hero-header">
        <div className="housing-title-line">
          <div>
            <span className="housing-eyebrow">{t("showroom.housing.eyebrow")}</span>
            <h1 className="housing-main-title">{t("showroom.housing.mainTitle")}</h1>
            <p className="housing-subtitle">{t("showroom.housing.subtitle")}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />
            <LanguageSelector />
          </div>
        </div>

        <div className="housing-pet-toggle-wrap">
          <button
            type="button"
            className={`pet-filter-pill ${hasPet ? "is-on" : ""}`}
            onClick={() => setHasPet(!hasPet)}
            aria-pressed={hasPet}
          >
            <PawPrint size={16} color={hasPet ? "var(--accent-orange)" : "var(--muted-foreground)"} />
            {hasPet ? t("showroom.housing.petApplied") : t("showroom.housing.petAsk")}
          </button>
        </div>
      </header>

      <div className="housing-cards-row">
        {HOUSING_OPTIONS.map((item) => {
          const isSelected = item.id === selectedId;
          const displayCount = activeCount > 0 ? activeCount : (item.id === "studio" ? 5 : item.id === "tworoom" ? 6 : 12);
          const repImg = pickProductImage(item.repCategory, { size: "thumb" });
          const displayName = repImg ? ((repImg as any).displayName || toDisplayName(repImg.productName)) : "";
          return (
            <button
              key={item.id}
              type="button"
              className={`housing-plan-card ${isSelected ? "is-active" : ""}`}
              onClick={() => {
                onSelect(item.id);
                setCareMode(item.id === "studio" ? "self" : "visit");
              }}
            >
              <div className="housing-plan-card-imgbox">
                <img src={item.image} alt={t(`showroom.housing.${item.id}.title`)} />
                <div className="housing-plan-overlay-chips">
                  <span className="chip-sqm">{t(`showroom.housing.${item.id}.sqmBadge`)}</span>
                  <span className="chip-type-tag">{item.id === "studio" ? t("showroom.housing.chipStudio") : item.id === "tworoom" ? t("showroom.housing.chipTworoom") : t("showroom.housing.chipApt")}</span>
                </div>
                {repImg && imageUrl(repImg.thumb) && (
                  <div className="housing-rep-thumb-badge">
                    <img
                      src={imageUrl(repImg.thumb)}
                      alt={`${displayName} ${repImg.colorName}`}
                      width={64}
                      height={64}
                      loading="lazy"
                      onError={(e) => { (e.currentTarget.parentElement as HTMLElement).style.display = "none"; }}
                    />
                  </div>
                )}
              </div>

              <div className="housing-plan-card-content">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className={`housing-cat-badge badge-${item.badgeType}`}>
                    {t(`showroom.housing.${item.id}.badge`)}
                  </span>
                  {repImg && (
                    <span className="line-clamp-2 max-w-[180px] break-keep text-[11px] text-muted-foreground text-right">
                      {displayName}
                    </span>
                  )}
                </div>
                <h3>{t(`showroom.housing.${item.id}.title`)}</h3>
                <h4 className="housing-spec-line">{t(`showroom.housing.${item.id}.specSummary`)}</h4>
                <p className="housing-appliance-line">
                  {hasPet
                    ? t("showroom.housing.petRecommendation")
                    : t("showroom.housing.configuredCount", { count: displayCount, defaultValue: `맞춤 코웨이 가전 ${displayCount}종 라인업` })}
                </p>

                <ul className="housing-feature-list">
                  {Array.from({ length: item.featureCount }, (_, idx) => (
                    <li key={idx}>
                      <Check size={13} className="check-icon" />
                      <span>{t(`showroom.housing.${item.id}.feature${idx + 1}`)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </button>
          );
        })}
      </div>

      <ErrorBoundary>
        <CareModeSelectionWidget
          careMode={careMode}
          onSelectCareMode={setCareMode}
          householdType={selectedId === "studio" ? t("household.single") : selectedId === "tworoom" ? t("household.couple") : t("household.family")}
        />
      </ErrorBoundary>
    </div>
  );
}
