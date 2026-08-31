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
  title: string;
  badge: string;
  badgeType: "cyan" | "blue" | "emerald";
  sqmBadge: string;
  specSummary: string;
  appliancesSummary: string;
  features: string[];
  image: string;
}

export const HOUSING_OPTIONS: HousingPlanOption[] = [
  {
    id: "studio",
    title: "원룸형 맞춤 코웨이 렌탈",
    badge: "1인 가구 특화",
    badgeType: "cyan",
    sqmBadge: "원룸 3D 평면도 (35m²)",
    specSummary: "생활공간 1 · 욕실 1 (35m²)",
    appliancesSummary: "매트리스, 공기청정기, 슬림정수기, 인덕션, 비데 5종",
    features: [
      "1인 직장인, 오피스텔 최적화",
      "원터치 자가관리 (월 -3,000원 추가 할인)",
    ],
    image: "/assets/slide3_studio.jpg",
  },
  {
    id: "tworoom",
    title: "투룸형 맞춤 코웨이 렌탈",
    badge: "신혼 / 2인 가구",
    badgeType: "blue",
    sqmBadge: "투룸 3D 평면도 (59m²)",
    specSummary: "방 1 · 거실 1 · 욕실 1 (59m²)",
    appliancesSummary: "매트리스, 거실 공청기, 정수기, 인덕션, 비데 6종",
    features: [
      "신혼부부 및 2인 가구 최적 구성",
      "거실과 침실 분리형 케어 패키지",
    ],
    image: "/assets/slide3_tworoom.jpg",
  },
  {
    id: "apt84",
    title: "다가구 맞춤 코웨이 렌탈",
    badge: "다가구 맞춤 홈케어",
    badgeType: "emerald",
    sqmBadge: "다가구 패밀리 아파트 (84m²)",
    specSummary: "안방-거실-주방-자녀방-욕실 (84m²)",
    appliancesSummary: "얼음정수기, 안마의자, 모션베드, 가습공청기 12종 + 하트서비스",
    features: [
      "3~4인 자녀 가구 종합 솔루션",
      "코디 4개월 고온·파동 살균 케어",
    ],
    image: "/assets/slide3_84a.jpg",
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
  const currentOption = HOUSING_OPTIONS.find((h) => h.id === selectedId) ?? HOUSING_OPTIONS[0];

  return (
    <div className="housing-screen-wrap">
      <header className="housing-screen-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
          <span className="housing-top-eyebrow">⌂ 02. {t.selectHousing.toUpperCase()}</span>
          <LanguageSelector />
        </div>
        <h1>{t.selectHousing} & 맞춤 큐레이션</h1>
        <p>거주 형태와 가족 구성원에 따라 최적의 가전 패키지와 관리 방식을 추천해 드립니다.</p>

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
            {hasPet ? "🐾 반려동물 케어 패키지 적용 중 (노블2 펫+방수커버)" : "반려동물(강아지/고양이)과 함께 사시나요? 🐾"}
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
                <img src={item.image} alt={item.title} />
                <div className="housing-plan-overlay-chips">
                  <span className="chip-sqm">📖 {item.sqmBadge}</span>
                  <span className="chip-type-tag">{item.id === "studio" ? "1인 실속형" : item.id === "tworoom" ? "2인 케어형" : "프리미엄 올케어"}</span>
                </div>
              </div>

              <div className="housing-plan-card-content">
                <span className={`housing-cat-badge badge-${item.badgeType}`}>
                  {item.badge}
                </span>
                <h3>{item.title}</h3>
                <h4 className="housing-spec-line">{item.specSummary}</h4>
                <p className="housing-appliance-line">{hasPet ? "🐾 노블2 펫 필터 + 펫방수 매트리스 결합 추천" : item.appliancesSummary}</p>

                <ul className="housing-feature-list">
                  {item.features.map((f) => (
                    <li key={f}>
                      <Check size={13} className="check-icon" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </button>
          );
        })}
      </div>

      {/* 가로 18cm 슬림 조리대 3D 실측 비교 게이지 */}
      <KitchenSpaceScaleWidget productName="아이콘 정수기2" widthCm={18} />

      {/* 라이프스타일 맞춤 관리 방식 (자가관리 vs 하트서비스) */}
      <CareModeSelectionWidget
        careMode={careMode}
        onSelectCareMode={setCareMode}
        householdType={currentOption.badge}
      />
    </div>
  );
}
