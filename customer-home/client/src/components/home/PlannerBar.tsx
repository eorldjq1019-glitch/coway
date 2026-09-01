import React from "react";
import { ArrowRight, Check } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { CATEGORY_KEY } from "@/lib/i18n/categoryMapping";

interface PlannerBarProps {
  selectedProductCount: number;
  selectedProducts: { id: string; category: string }[];
  formattedTotalMonthlyFee: string;
  onOpenSummary: () => void;
  planNotice: string | null;
}

export function PlannerBar({
  selectedProductCount,
  selectedProducts,
  formattedTotalMonthlyFee,
  onOpenSummary,
  planNotice,
}: PlannerBarProps) {
  const { t } = useI18n();
  return (
    <footer className={`rental-planner ${selectedProductCount ? "has-product" : ""}`}>
      <div className="planner-status">
        <span className="planner-dot" />
        <span><small>{t("showroom.planner.autoSave")}</small><b>{t("showroom.planner.myPlan")}</b></span>
      </div>
      <div className="planner-summary" aria-label={t("a11y.planner.selectedCount", { count: String(selectedProductCount) })}>
        {selectedProductCount ? (
          <><small>{t("showroom.planner.selectedCount", { count: String(selectedProductCount).padStart(2, "0") })}</small><b>{t("showroom.product.monthlyFee", { fee: formattedTotalMonthlyFee })}</b></>
        ) : (
          <><small>{t("showroom.planner.selectPrompt")}</small><b>{t("showroom.planner.fitPlanTitle")}</b></>
        )}
      </div>
      {selectedProducts.length > 0 && (
        <div className="planner-product-mini">
          {selectedProducts.slice(0, 2).map((product) => (
            <span key={product.id}>{t(`product.category.${CATEGORY_KEY[product.category] ?? product.category}`, { defaultValue: product.category })}</span>
          ))}
          {selectedProducts.length > 2 && <span>+{selectedProducts.length - 2}</span>}
        </div>
      )}
      {planNotice && <p className="planner-notice" role="status"><Check size={12} /> {planNotice}</p>}
      <button className="planner-action" disabled={!selectedProductCount} onClick={onOpenSummary}>
        {selectedProductCount ? t("showroom.planner.reviewPlanBtn") : t("showroom.planner.browseProductsBtn")}
        <ArrowRight size={16} />
      </button>
    </footer>
  );
}
