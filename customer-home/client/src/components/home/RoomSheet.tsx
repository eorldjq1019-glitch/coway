import React from "react";
import { Check, ChevronRight, Plus } from "lucide-react";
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
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="room-product-sheet">
        <SheetHeader className="room-sheet-header">
          <span>{currentScene.number} / {currentScene.label}</span>
          <SheetTitle>이 공간의 가전을 살펴보세요.</SheetTitle>
          <SheetDescription>원하는 제품을 탭해 플랜에 바로 담을 수 있습니다.</SheetDescription>
        </SheetHeader>
        <div className="room-sheet-products">
          {roomProducts.map((product) => {
            const isSelected = selectedIds.includes(product.id);
            return (
              <button key={product.id} className={isSelected ? "is-selected" : ""} onClick={() => onToggleProduct(product)}>
                <img src={product.image} alt="" loading="lazy" />
                <span><small>{product.category}</small><b>{product.name}</b><em>{product.price}</em></span>
                <i>{isSelected ? <Check size={16} /> : <Plus size={16} />}</i>
              </button>
            );
          })}
        </div>
        <SheetFooter className="room-sheet-footer">
          <SheetClose asChild>
            <button>공간으로 돌아가기 <ChevronRight size={16} /></button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
