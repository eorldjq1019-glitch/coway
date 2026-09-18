import React from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { PromoCategoryKey } from "./promoContent";
import { PromoBarForm } from "./PromoBarForm";

interface PromoConsultBarProps {
  expanded: boolean;
  done: boolean;
  onExpand: () => void;
  onCollapse: () => void;
  onToggle: () => void;
  onSuccess: () => void;
  selectedProductId?: string;
  selectedCategorySlug?: PromoCategoryKey;
  barRef?: React.Ref<HTMLDivElement>;
  firstFieldRef?: React.RefObject<HTMLInputElement | null>;
}

export function PromoConsultBar({
  expanded,
  done,
  onToggle,
  onSuccess,
  selectedProductId,
  selectedCategorySlug,
  barRef,
  firstFieldRef,
}: PromoConsultBarProps) {
  const { t } = useI18n();

  return (
    <div
      ref={barRef}
      role="region"
      aria-label={t("promo.bar.collapsed")}
      className="fixed bottom-0 inset-x-0 z-40 bg-[var(--promo-navy)] text-white border-t border-[var(--promo-navy)] shadow-2xl transition-all"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        {done ? (
          <div className="h-14 flex items-center justify-center text-center text-sm font-semibold text-white">
            {t("promo.done")}
          </div>
        ) : (
          <div>
            {/* Mobile collapsed bar button */}
            <div className="block lg:hidden">
              {!expanded ? (
                <button
                  type="button"
                  onClick={onToggle}
                  aria-expanded={expanded}
                  aria-controls="promo-bar-form"
                  className="w-full h-14 flex items-center justify-between px-2 text-sm font-bold text-white cursor-pointer"
                >
                  <span>{t("promo.bar.collapsed")}</span>
                  <span className="text-xs text-white/80">▲</span>
                </button>
              ) : (
                <div id="promo-bar-form" className="py-3 space-y-2">
                  <div className="flex items-center justify-between pb-1 border-b border-white/20">
                    <span className="text-xs font-bold text-white">
                      {t("promo.bar.submit")}
                    </span>
                    <button
                      type="button"
                      onClick={onToggle}
                      aria-label={t("promo.bar.collapse")}
                      aria-expanded={expanded}
                      aria-controls="promo-bar-form"
                      className="text-xs text-white/70 hover:text-white px-1 cursor-pointer"
                    >
                      ▼
                    </button>
                  </div>
                  <PromoBarForm
                    firstFieldRef={firstFieldRef}
                    expanded={expanded}
                    selectedProductId={selectedProductId}
                    selectedCategorySlug={selectedCategorySlug}
                    onSuccess={onSuccess}
                  />
                </div>
              )}
            </div>

            {/* Desktop persistent / expanded bar */}
            <div className="hidden lg:block py-3">
              <PromoBarForm
                firstFieldRef={firstFieldRef}
                expanded={expanded}
                selectedProductId={selectedProductId}
                selectedCategorySlug={selectedCategorySlug}
                onSuccess={onSuccess}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
