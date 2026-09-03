import React, { useState } from "react";
import { ArrowLeft, LayoutGrid, Eye, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { Product } from "../types";
import { HousingTypeId, HOUSING_OPTIONS } from "./HousingSelectionScreen";
import { APPLIANCE_LINEUP, ApplianceItem, ShowroomBottomApplianceBar } from "./ShowroomBottomApplianceBar";
import { BudgetSlider } from "./BudgetSlider";
import { ShowroomFloorplanView } from "./ShowroomFloorplanView";
import { ShowroomRealsceneView } from "./ShowroomRealsceneView";
import { MobileCartSheet } from "./MobileCartSheet";
import { LanguageSelector } from "../common/LanguageSelector";
import { RentalTerm, termToYears } from "@/lib/rentalTerm";
import "./HybridShowroom1An.css";

interface HybridShowroom1AnProps {
  housingTypeId: HousingTypeId;
  onChangeHousingType: () => void;
  products: Product[];
  selectedProducts: Product[];
  selectedIds: string[];
  onToggleProduct: (product: Product) => void;
  term: RentalTerm | string;
  onSelectTerm: (term: any) => void;
  onRemoveProduct: (id: string) => void;
  onClearPlan: () => void;
  onProceedToBooking: () => void;
  onOpenShareDialog: () => void;
  isCartOpen?: boolean;
  onOpenCart?: () => void;
  onCloseCart?: () => void;
}

export function HybridShowroom1An({
  housingTypeId,
  onChangeHousingType,
  products,
  selectedProducts,
  selectedIds,
  onToggleProduct,
  term,
  onSelectTerm,
  onRemoveProduct,
  onClearPlan,
  onProceedToBooking,
  onOpenShareDialog,
  isCartOpen: controlledIsCartOpen,
  onOpenCart: controlledOnOpenCart,
  onCloseCart: controlledOnCloseCart,
}: HybridShowroom1AnProps) {
  const { t } = useI18n();
  const [viewMode, setViewMode] = useState<"floorplan" | "realscene">("floorplan");
  const [localIsCartOpen, setLocalIsCartOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const isCartOpen = controlledIsCartOpen !== undefined ? controlledIsCartOpen : localIsCartOpen;
  const handleOpenCart = controlledOnOpenCart ?? (() => setLocalIsCartOpen(true));
  const handleCloseCart = controlledOnCloseCart ?? (() => setLocalIsCartOpen(false));

  const [currentAppliance, setCurrentAppliance] = useState<ApplianceItem>(
    APPLIANCE_LINEUP[0] ?? { id: "purifier", name: t("product.category.waterPurifier"), category: t("product.category.waterPurifier"), icon: "/products/coway_purifier.png", room: "kitchen" }
  );
  const [modelIndex, setModelIndex] = useState(0);
  const housingMeta = HOUSING_OPTIONS.find((h) => h.id === housingTypeId) ?? HOUSING_OPTIONS[2];

  const handleSelectAppliance = (item: ApplianceItem) => {
    setCurrentAppliance(item);
    setModelIndex(0);
    setViewMode("realscene");
  };

  const handleBack = () => {
    if (viewMode === "realscene") setViewMode("floorplan");
    else onChangeHousingType();
  };

  const backLabel = viewMode === "realscene"
    ? t("showroom.hybrid.floorplanBtn")
    : housingMeta ? t(`showroom.housing.${housingMeta.id}.title`) : t("showroom.hybrid.changeHousingBtn");

  return (
    <div className="hybrid-1an-showroom-wrapper">
      {/* 1. 최상단 헤더 바 */}
      <header className="hybrid-1an-top-bar">
        <button
          type="button"
          className="top-housing-change-btn"
          onClick={handleBack}
          aria-label={t("a11y.common.goBack")}
        >
          <ArrowLeft size={14} />
          <span>{backLabel}</span>
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {viewMode === "realscene" && (
            <button
              type="button"
              className="top-viewmode-toggle-btn"
              onClick={() => setViewMode("floorplan")}
            >
              <LayoutGrid size={13} />
              <span>{t("showroom.hybrid.floorplanBtn")}</span>
            </button>
          )}

          {viewMode === "floorplan" && (
            <button
              type="button"
              className="top-viewmode-toggle-btn"
              onClick={() => setViewMode("realscene")}
            >
              <Eye size={13} />
              <span>{t("showroom.hybrid.realsceneViewAppliance", { name: t(`showroom.dock.${currentAppliance.id}`) })}</span>
            </button>
          )}

          <button type="button" className="top-viewmode-toggle-btn" onClick={() => setBudgetOpen(!budgetOpen)}>
            <Sparkles size={13} />
            <span>{budgetOpen ? "예산 닫기" : "예산 맞춤"}</span>
          </button>

          <LanguageSelector />
        </div>
      </header>

      {/* 2. 메인 뷰어 영역 (도면 ↔ 실사 쇼룸) */}
      <main className="hybrid-1an-main-stage" style={{ position: "relative" }}>
        {budgetOpen && (
          <div style={{ position: "absolute", top: "12px", right: "12px", zIndex: 45, width: "330px", maxWidth: "92vw" }}>
            <BudgetSlider
              candidateProducts={products as any}
              onSelectCombination={(prods) => {
                prods.forEach((p) => { if (!selectedIds.includes(p.id)) onToggleProduct(p as any); });
                setBudgetOpen(false);
              }}
            />
          </div>
        )}
        {viewMode === "floorplan" ? (
          <ShowroomFloorplanView
            housingTypeId={housingTypeId}
            onEnterRealScene={handleSelectAppliance}
            lastVisitedAppliance={currentAppliance}
          />
        ) : (
          <ShowroomRealsceneView
            housingTypeId={housingTypeId}
            currentAppliance={currentAppliance}
            onSelectAppliance={(item) => {
              setCurrentAppliance(item);
              setModelIndex(0);
            }}
            products={products}
            currentModelIndex={modelIndex}
            onModelIndexChange={setModelIndex}
            selectedIds={selectedIds}
            onToggleProduct={onToggleProduct}
          />
        )}
      </main>

      {/* 3. 하단 8대 가전 독 바 */}
      <ShowroomBottomApplianceBar
        selectedApplianceId={currentAppliance.id}
        onSelectAppliance={handleSelectAppliance}
        selectedCount={selectedIds.length}
        onOpenCart={handleOpenCart}
      />

      {/* 4. 모바일 프리미엄 슬라이드업 장바구니 바텀시트 */}
      <MobileCartSheet
        isOpen={isCartOpen}
        onClose={handleCloseCart}
        selectedProducts={selectedProducts}
        selectedIds={selectedIds}
        term={typeof term === "number" ? `${termToYears(term)}년` : term}
        onSelectTerm={onSelectTerm}
        onRemoveProduct={onRemoveProduct}
        onClearPlan={onClearPlan}
        onProceedToBooking={onProceedToBooking}
        onOpenShareDialog={onOpenShareDialog}
      />
    </div>
  );
}
