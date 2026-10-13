import React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, PhoneCall, FileText, Image as ImageIcon, Share2, RotateCcw, ArrowRight } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { useFlag } from "@/contexts/FlagContext";
import { QUOTE_FLAG_TEXT } from "@/lib/quoteFlagText";
import { Product } from "../types";
import { CartProductList } from "./CartProductList";
import { CartBenefitCalculator } from "./CartBenefitCalculator";
import { parseLegacyTerm } from "@/lib/rentalTerm";
import { computeCartTotals } from "@/lib/cartQuote";
import { trpc } from "@/lib/trpc";
import { DEFAULT_PRICING_RULES } from "../../../../../shared/pricing";
import { openEstimatePdfWindow, downloadEstimateImage } from "@/lib/pdfEstimateUtils";
import "./MobileCartSheet.css";

interface MobileCartSheetProps {
  isOpen: boolean;
  onClose: () => void;
  selectedProducts: Product[];
  selectedIds: string[];
  term: string;
  onSelectTerm: (term: string) => void;
  onRemoveProduct: (id: string) => void;
  onClearPlan: () => void;
  onProceedToBooking: () => void;
  onOpenShareDialog: () => void;
}

export function MobileCartSheet({
  isOpen,
  onClose,
  selectedProducts,
  term,
  onSelectTerm,
  onRemoveProduct,
  onClearPlan,
  onProceedToBooking,
  onOpenShareDialog,
}: MobileCartSheetProps) {
  const { t } = useI18n();
  const quoteOn = useFlag("online_quote");
  const { data: pricingRules = DEFAULT_PRICING_RULES } = trpc.pricingRules.get.useQuery(undefined, { staleTime: 60_000 });
  if (!isOpen) return null;

  // 화면 표시와 견적서가 같은 계산을 쓴다. p.price 문자열 파싱은 약정이 반영되지 않아 제거했다.
  const totals = computeCartTotals(selectedProducts, parseLegacyTerm(term), pricingRules);

  const estimateOptions = {
    selectedProducts,
    term,
    totalMonthlyFee: totals.rawMonthly,
    formattedTotalMonthlyFee: totals.rawMonthly.toLocaleString(),
  };

  const handlePrintPdf = () => openEstimatePdfWindow(estimateOptions);
  const handleSaveImage = () => downloadEstimateImage(estimateOptions);

  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="mobile-cart-backdrop" />
        <DialogPrimitive.Content className="mobile-cart-container" aria-describedby={undefined}>
          <div className="cart-drag-handle" />

          {/* 1. 시트 헤더 */}
          <header className="cart-sheet-header">
            <div>
              <span className="cart-eyebrow">COWAY RENTAL PLAN</span>
              <DialogPrimitive.Title asChild>
                <h3>{t("showroom.cart.sheetTitle")}</h3>
              </DialogPrimitive.Title>
            </div>
            <div className="header-actions">
              {selectedProducts.length > 0 && (
                <button type="button" className="cart-clear-btn" onClick={onClearPlan} title={t("showroom.cart.clearCartTooltip")} aria-label={t("showroom.cart.clearCartTooltip")}>
                  <RotateCcw size={12} />
                  <span>{t("showroom.cart.clearAll")}</span>
                </button>
              )}
              <DialogPrimitive.Close asChild>
                <button type="button" className="cart-close-btn" aria-label={t("a11y.common.close")}>
                  <X size={18} />
                </button>
              </DialogPrimitive.Close>
            </div>
          </header>

          {/* 2. 스크롤 본문 */}
          <div className="cart-sheet-body">
            <CartProductList
              selectedProducts={selectedProducts}
              onRemoveProduct={onRemoveProduct}
              onExploreMore={onClose}
            />

            {selectedProducts.length > 0 && (
              <CartBenefitCalculator
                selectedProducts={selectedProducts}
                term={term}
                onSelectTerm={onSelectTerm}
              />
            )}
          </div>

          {/* 3. 하단 액션 바 (이미지 저장 / PDF / 공유 / 간편 상담) */}
          {selectedProducts.length > 0 ? (
            <footer className="cart-sheet-footer">
              {quoteOn ? (
              <div className="footer-sub-actions-row-3">
                <button type="button" className="footer-action-chip" onClick={handleSaveImage}>
                  <ImageIcon size={14} />
                  <span>{t("showroom.cart.saveImage")}</span>
                </button>
                <button type="button" className="footer-action-chip" onClick={handlePrintPdf}>
                  <FileText size={14} />
                  <span>{t("showroom.cart.printPdf")}</span>
                </button>
                <button type="button" className="footer-action-chip" onClick={onOpenShareDialog}>
                  <Share2 size={14} />
                  <span>{t("showroom.cart.shareKakao")}</span>
                </button>
              </div>
              ) : (
                <p className="text-[11px] text-muted-foreground">{QUOTE_FLAG_TEXT.quoteOff}</p>
              )}

              <button
                type="button"
                className="footer-vip-consult-btn"
                onClick={() => {
                  onClose();
                  onProceedToBooking();
                }}
              >
                <PhoneCall size={16} />
                <span>{t("showroom.cart.bookingConsultBtn")}</span>
                <ArrowRight size={16} />
              </button>
            </footer>
          ) : (
            <footer className="cart-sheet-footer">
              <button type="button" className="footer-explore-btn" onClick={onClose}>
                {t("showroom.cart.exploreAppliancesBtn")}
              </button>
            </footer>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
