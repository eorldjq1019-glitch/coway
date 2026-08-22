import React from "react";
import { ArrowRight, Check, Plus, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Product, Scene, formatRentalPrice } from "./types";

interface RoomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentScene: Scene;
  roomProducts: Product[];
  selectedIds: string[];
  term: string;
  onToggleProduct: (product: Product) => void;
}

export function RoomSheet({
  open,
  onOpenChange,
  currentScene,
  roomProducts,
  selectedIds,
  term,
  onToggleProduct,
}: RoomSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="room-product-sheet">
        <SheetHeader>
          <SheetTitle>{currentScene.label}의 렌탈 가전</SheetTitle>
          <SheetDescription>이 공간에서 선택할 수 있는 제품 목록입니다.</SheetDescription>
        </SheetHeader>
        <div className="sheet-product-list">
          {roomProducts.map((product) => {
            const isSelected = selectedIds.includes(product.id);
            return (
              <div key={product.id} className="sheet-product-card">
                <img src={product.image} alt={product.name} />
                <div className="sheet-product-info">
                  <span className="sheet-product-category">{product.category}</span>
                  <b>{product.name}</b>
                  <small>{product.specs[0]} · {product.specs[1]}</small>
                  <em>{formatRentalPrice(product, term)}</em>
                </div>
                <button
                  className={`sheet-product-toggle ${isSelected ? "selected" : ""}`}
                  onClick={() => onToggleProduct(product)}
                >
                  {isSelected ? <Check size={14} /> : <Plus size={14} />}
                  <span>{isSelected ? "선택됨" : "담기"}</span>
                </button>
              </div>
            );
          })}
        </div>
      </SheetContent>
    </Sheet>
  );
}
