import React from "react";
import { ShoppingBag } from "lucide-react";
import { STORE_TEXT } from "../storeTexts";

interface ProductMobileBottomBarProps {
  onAddToCart: () => void;
  onConsult: () => void;
  onApply: () => void;
  monthlyTotal?: number;
}

export function ProductMobileBottomBar({
  onAddToCart,
  onConsult,
  onApply,
  monthlyTotal,
}: ProductMobileBottomBarProps) {
  return (
    <div className="fixed bottom-0 inset-x-0 z-40 bg-background/95 backdrop-blur-md border-t border-border p-3 md:hidden flex items-center gap-2 shadow-[0_-4px_16px_rgba(0,0,0,0.08)]">
      {/* 담기 버튼 */}
      <button
        type="button"
        onClick={onAddToCart}
        className="w-11 h-11 shrink-0 rounded-lg border border-border flex items-center justify-center text-foreground hover:bg-muted/50"
        aria-label={STORE_TEXT.addToCart}
      >
        <ShoppingBag className="w-5 h-5" />
      </button>

      {/* 제품 상담 문의 */}
      <button
        type="button"
        onClick={onConsult}
        className="flex-1 py-2.5 px-2 rounded-lg border border-primary text-primary font-bold text-xs hover:bg-primary/5 min-h-[44px] flex items-center justify-center text-center"
      >
        {STORE_TEXT.btnConsult}
      </button>

      {/* 렌탈 신청 */}
      <button
        type="button"
        onClick={onApply}
        className="flex-1 py-2.5 px-2 rounded-lg bg-primary text-primary-foreground font-bold text-xs hover:bg-primary/90 min-h-[44px] flex items-center justify-center text-center shadow-sm"
      >
        {STORE_TEXT.btnApply}
      </button>
    </div>
  );
}

export default ProductMobileBottomBar;
