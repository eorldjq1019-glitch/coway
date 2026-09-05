import React from "react";
import { ArrowLeft, Box, Image as ImageIcon, Calculator, Info } from "lucide-react";
import { LanguageSelector } from "../common/LanguageSelector";
import { useI18n } from "@/lib/i18n/useI18n";
import "./ShowroomHeader.css";

export interface ShowroomHeaderProps {
  title: string;
  isFloorplan: boolean;
  onBack: () => void;
  onToggleFloorplan: () => void;
  onOpenBudget: () => void;
}

export function ShowroomHeader({
  title,
  isFloorplan,
  onBack,
  onToggleFloorplan,
  onOpenBudget,
}: ShowroomHeaderProps) {
  const { t } = useI18n();

  return (
    <header className="showroom-mobile-header" role="banner">
      <div className="header-left">
        <button
          type="button"
          className="header-icon-btn back-btn"
          onClick={onBack}
          aria-label={t("common.back", { defaultValue: "뒤로가기" })}
        >
          <ArrowLeft size={20} />
        </button>
      </div>

      <div className="header-center">
        <h1 className="header-title-text" title={title}>
          {title}
        </h1>
      </div>

      <div className="header-right">
        <button
          type="button"
          className="header-icon-btn view-toggle-btn"
          onClick={onToggleFloorplan}
          aria-label={isFloorplan ? t("showroom.view.realscene", { defaultValue: "실사 뷰" }) : t("showroom.view.floorplan", { defaultValue: "도면 뷰" })}
        >
          {isFloorplan ? <ImageIcon size={19} /> : <Box size={19} />}
          <span className="hidden sm:inline text-xs ml-1 font-medium">
            {isFloorplan ? t("showroom.view.realscene", { defaultValue: "실사 뷰" }) : t("showroom.view.floorplan", { defaultValue: "도면 뷰" })}
          </span>
        </button>

        <button
          type="button"
          className="header-icon-btn budget-btn"
          onClick={onOpenBudget}
          aria-label={t("showroom.budget.title", { defaultValue: "예산 시뮬레이터" })}
        >
          <Calculator size={19} />
          <span className="hidden sm:inline text-xs ml-1 font-medium">
            {t("showroom.budget.btn", { defaultValue: "예산" })}
          </span>
        </button>

        <button
          type="button"
          className="header-icon-btn legal-info-btn"
          onClick={() => {
            const footerEl = document.querySelector("footer") || document.getElementById("site-footer");
            footerEl?.scrollIntoView({ behavior: "smooth" });
          }}
          aria-label={t("showroom.footerHandle", { defaultValue: "사업자 정보" })}
          title={t("showroom.footerHandle", { defaultValue: "사업자 정보" })}
        >
          <Info size={19} />
          <span className="sr-only">{t("showroom.footerHandle", { defaultValue: "사업자 정보" })}</span>
        </button>

        <div className="header-lang-wrap">
          <LanguageSelector />
        </div>
      </div>
    </header>
  );
}

export default ShowroomHeader;
