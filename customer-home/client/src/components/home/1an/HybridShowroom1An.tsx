import React, { useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { Product } from "../types";
import { HousingTypeId, HOUSING_OPTIONS } from "./HousingSelectionScreen";
import { APPLIANCE_LINEUP, ApplianceItem, ShowroomBottomApplianceBar } from "./ShowroomBottomApplianceBar";
import { BudgetSlider } from "./BudgetSlider";
import { ShowroomFloorplanView } from "./ShowroomFloorplanView";
import { ShowroomRealsceneView } from "./ShowroomRealsceneView";
import { MobileCartSheet } from "./MobileCartSheet";
import { ShowroomHeader } from "./ShowroomHeader";
import { RentalTerm, termToYears } from "@/lib/rentalTerm";
import { track } from "@/lib/track";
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
  onScrollToFooter?: () => void;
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
  onScrollToFooter,
}: HybridShowroom1AnProps) {
  const { t } = useI18n();
  const [viewMode, setViewMode] = useState<"floorplan" | "realscene">("floorplan");
  const [localIsCartOpen, setLocalIsCartOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [showHint, setShowHint] = useState(true);

  const isCartOpen = controlledIsCartOpen !== undefined ? controlledIsCartOpen : localIsCartOpen;
  const handleOpenCart = controlledOnOpenCart ?? (() => setLocalIsCartOpen(true));
  const handleCloseCart = controlledOnCloseCart ?? (() => setLocalIsCartOpen(false));

  const [currentAppliance, setCurrentAppliance] = useState<ApplianceItem>(
    APPLIANCE_LINEUP[0] ?? { id: "purifier", name: t("product.category.waterPurifier"), category: t("product.category.waterPurifier"), icon: "/products/coway_purifier.png", room: "kitchen" }
  );
  const [modelIndex, setModelIndex] = useState(0);
  const [linkedApplianceId, setLinkedApplianceId] = useState<string | null>(null);
  const [bouncingPinId, setBouncingPinId] = useState<string | null>(null);
  const housingMeta = HOUSING_OPTIONS.find((h) => h.id === housingTypeId) ?? HOUSING_OPTIONS[2];

  useEffect(() => {
    setShowHint(true);
    const timer = setTimeout(() => setShowHint(false), 3000);
    return () => clearTimeout(timer);
  }, [viewMode, currentAppliance.id]);

  const handleSelectAppliance = (item: ApplianceItem) => {
    track("cta_click", "marker_click", { applianceId: item.id, housing: housingTypeId });
    setCurrentAppliance(item);
    setModelIndex(0);
    setViewMode("realscene");
  };

  const handlePinHighlight = (pinId: string) => {
    setLinkedApplianceId(pinId);
    setTimeout(() => setLinkedApplianceId((cur) => (cur === pinId ? null : cur)), 1500);
  };

  const handleBack = () => {
    if (viewMode === "realscene") setViewMode("floorplan");
    else onChangeHousingType();
  };

  const headerTitle = viewMode === "realscene"
    ? (currentAppliance.name || t(`showroom.dock.${currentAppliance.id}`))
    : (housingMeta ? t(`showroom.housing.${housingMeta.id}.title`) : t("showroom.hybrid.changeHousingBtn"));

  return (
    <div className="hybrid-1an-showroom-wrapper pt-[56px]">
      <ShowroomHeader
        title={headerTitle}
        isFloorplan={viewMode === "floorplan"}
        onBack={handleBack}
        onToggleFloorplan={() => setViewMode(viewMode === "floorplan" ? "realscene" : "floorplan")}
        onOpenBudget={() => setBudgetOpen(!budgetOpen)}
      />

      {viewMode === "floorplan" && showHint && (
        <div className="showroom-hint-banner fixed top-[56px] left-0 right-0 z-30 bg-primary/95 text-primary-foreground text-center py-1.5 px-4 text-xs font-semibold shadow-sm transition-opacity duration-500">
          {t("showroom.floorplan.hint", { defaultValue: "핀을 터치하여 3D 공간별 가전을 확인하세요" })}
        </div>
      )}

      {/* 2. 메인 뷰어 영역 (도면 ↔ 실사 쇼룸) */}
      <main className="hybrid-1an-main-stage relative">
        {budgetOpen && (
          <div className="fixed top-[56px] right-3 z-40 w-[330px] max-w-[92vw] max-h-[calc(100vh-68px)] overflow-y-auto">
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
            onPinHighlight={handlePinHighlight}
            bouncingPinId={bouncingPinId}
            products={products}
            selectedProducts={selectedProducts}
            term={term}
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
        onSelectAppliance={(item) => {
          if (viewMode === "floorplan") {
            setBouncingPinId(item.id);
            setTimeout(() => setBouncingPinId(null), 1000);
            setCurrentAppliance(item);
          } else {
            handleSelectAppliance(item);
          }
        }}
        selectedCount={selectedIds.length}
        onOpenCart={handleOpenCart}
        housingTypeId={housingTypeId}
        linkedApplianceId={linkedApplianceId}
        onScrollToFooter={onScrollToFooter}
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
