import React, { useState } from "react";
import { Check, PawPrint } from "lucide-react";
import { CareModeSelectionWidget, CareMode } from "../CareModeSelectionWidget";
import { LanguageSelector } from "../common/LanguageSelector";
import { useI18n } from "@/lib/i18n/useI18n";
import { useHomeProducts } from "@/hooks/useHomeProducts";
import "./HousingSelectionScreen.css";

export type HousingTypeId = "studio" | "tworoom" | "apt84";

export interface HousingPlanOption {
  id: HousingTypeId;
  badgeType: "cyan" | "blue" | "emerald";
  image: string;
  featureCount: number;
}

export const HOUSING_OPTIONS: HousingPlanOption[] = [
  {
    id: "studio",
    badgeType: "cyan",
    image: "/assets/slide3_studio.jpg",
    featureCount: 2,
  },
  {
    id: "tworoom",
    badgeType: "blue",
    image: "/assets/slide3_tworoom.jpg",
    featureCount: 2,
  },
  {
    id: "apt84",
    badgeType: "emerald",
    image: "/assets/slide3_84a.jpg",
    featureCount: 2,
  },
];

interface HousingSelectionScreenProps {
  onSelect: (typeId: HousingTypeId) => void;
  selectedId?: HousingTypeId;
}

export function HousingSelectionScreen({ onSelect, selectedId = "apt84" }: HousingSelectionScreenProps) {
  const [hasPet, setHasPet] = useState(false);
  const [careMode, setCareMode] = useState<CareMode>(selectedId === "studio" ? "self" : "visit");

  const { t } = useI18n();
  const { products = [] } = useHomeProducts();
  const activeCount = products.filter((p: any) => p.status !== "discontinued").length;

  return (
    <div className="housing-selection-screen" data-theme="showroom">
      <header className="housing-hero-header">
        <div className="housing-title-line">
          <div>
            <span className="housing-eyebrow">{t("showroom.housing.eyebrow")}</span>
            <h1 className="housing-main-title">{t("showroom.housing.mainTitle")}</h1>
            <p className="housing-subtitle">{t("showroom.housing.subtitle")}</p>
          </div>
          <LanguageSelector />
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
                  <span className="chip-sqm">📖 {t(`showroom.housing.${item.id}.sqmBadge`)}</span>
                  <span className="chip-type-tag">{item.id === "studio" ? t("showroom.housing.chipStudio") : item.id === "tworoom" ? t("showroom.housing.chipTworoom") : t("showroom.housing.chipApt")}</span>
                </div>
              </div>

              <div className="housing-plan-card-content">
                <span className={`housing-cat-badge badge-${item.badgeType}`}>
                  {t(`showroom.housing.${item.id}.badge`)}
                </span>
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

      {/* 라이프스타일 맞춤 관리 방식 (자가관리 vs 방문관리) */}
      <CareModeSelectionWidget
        careMode={careMode}
        onSelectCareMode={setCareMode}
        householdType={selectedId === "studio" ? t("household.single") : selectedId === "tworoom" ? t("household.couple") : t("household.family")}
      />
    </div>
  );
}
