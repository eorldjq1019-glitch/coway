import React, { useState } from "react";
import { Check, Heart, Sparkles, PawPrint } from "lucide-react";
import { CareModeSelectionWidget, CareMode } from "../CareModeSelectionWidget";
import { KitchenSpaceScaleWidget } from "./KitchenSpaceScaleWidget";
import { LanguageSelector } from "../common/LanguageSelector";
import { useI18n } from "@/lib/i18n/useI18n";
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

  return (
    <div className="housing-screen-wrap">
      <header className="housing-screen-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
          <span className="housing-top-eyebrow">{t("showroom.housing.stepEyebrow")} {t("selectHousing").toUpperCase()}</span>
          <LanguageSelector />
        </div>
        <h1>{t("selectHousing")} & {t("showroom.housing.curationTitle")}</h1>
        <p>{t("showroom.housing.description")}</p>

        {/* 펫팸족 원클릭 토글 버튼 */}
        <div style={{ display: "flex", justifyContent: "center", marginTop: "12px" }}>
          <button
            type="button"
            onClick={() => setHasPet(!hasPet)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 16px",
              borderRadius: "20px",
              border: hasPet ? "2px solid #ea580c" : "1.5px solid #d1d5db",
              background: hasPet ? "#fff7ed" : "#ffffff",
              color: hasPet ? "#ea580c" : "#4b5563",
              fontWeight: 700,
              fontSize: "12px",
              cursor: "pointer",
              boxShadow: hasPet ? "0 2px 8px rgba(234, 88, 12, 0.15)" : "none",
              transition: "all 0.2s ease",
            }}
          >
            <PawPrint size={16} color={hasPet ? "#ea580c" : "#9ca3af"} />
            {hasPet ? t("showroom.housing.petApplied") : t("showroom.housing.petAsk")}
          </button>
        </div>
      </header>

      <div className="housing-cards-row">
        {HOUSING_OPTIONS.map((item) => {
          const isSelected = item.id === selectedId;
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
                <p className="housing-appliance-line">{hasPet ? t("showroom.housing.petRecommendation") : t(`showroom.housing.${item.id}.appliancesSummary`)}</p>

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

      {/* 가로 18cm 슬림 조리대 3D 실측 비교 게이지 */}
      <KitchenSpaceScaleWidget productName={t("product.iconWaterPurifier2")} widthCm={18} />

      {/* 라이프스타일 맞춤 관리 방식 (자가관리 vs 하트서비스) */}
      <CareModeSelectionWidget
        careMode={careMode}
        onSelectCareMode={setCareMode}
        householdType={selectedId === "studio" ? t("household.single") : selectedId === "tworoom" ? t("household.couple") : t("household.family")}
      />
    </div>
  );
}
