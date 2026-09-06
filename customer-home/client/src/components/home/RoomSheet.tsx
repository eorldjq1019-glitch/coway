import React from "react";
import { Check, ChevronRight, Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { CATEGORY_KEY } from "@/lib/i18n/categoryMapping";
import { useProductImageFallback } from "@/hooks/useProductImageFallback";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Product, Scene } from "./types";

interface RoomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentScene: Scene;
  roomProducts: Product[];
  selectedIds: string[];
  onToggleProduct: (product: Product) => void;
}

export function RoomSheet({
  open,
  onOpenChange,
  currentScene,
  roomProducts,
  selectedIds,
  onToggleProduct,
}: RoomSheetProps) {
  const { t } = useI18n();
  const { onError } = useProductImageFallback();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="room-product-sheet">
        <SheetHeader className="room-sheet-header">
          <span>{currentScene.number} / {currentScene.label}</span>
          <SheetTitle>{t("showroom.roomSheet.title")}</SheetTitle>
          <SheetDescription>{t("showroom.roomSheet.desc")}</SheetDescription>
        </SheetHeader>
        <div className="room-sheet-products">
          {roomProducts.map((product) => {
            const isSelected = selectedIds.includes(product.id);
            return (
              <button key={product.id} className={isSelected ? "is-selected" : ""} onClick={() => onToggleProduct(product)}>
                <img src={product.image} alt="" loading="lazy" onError={onError(product.category || product.id)} />
                <span><small>{t(`product.category.${CATEGORY_KEY[product.category] ?? product.category}`, { defaultValue: product.category })}</small><b>{product.name}</b><em>{product.price}</em></span>
                <i>{isSelected ? <Check size={16} /> : <Plus size={16} />}</i>
              </button>
            );
          })}
        </div>
        <SheetFooter className="room-sheet-footer">
          <SheetClose asChild>
            <button>{t("showroom.roomSheet.backToSpace")} <ChevronRight size={16} /></button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
