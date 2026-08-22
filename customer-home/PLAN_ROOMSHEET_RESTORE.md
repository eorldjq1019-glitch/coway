# RoomSheet(모바일 방별 제품 시트) 원본 구조로 복원

## 배경
`ProductDetailPanel.tsx`, `PlannerBar.tsx`와 같은 패턴 — `RoomSheet.tsx`가
원본과 다른 클래스명(`sheet-product-list`, `sheet-product-card`,
`sheet-product-info`, `sheet-product-category`, `sheet-product-toggle`)으로
재작성돼 있고, 이 클래스들은 기존 CSS에 정의가 없다(언스타일 상태). 원본은
`room-sheet-products`(및 관련 `room-sheet-header`/`room-sheet-footer` — 이건
CSS `index.css`/`HomeUx.css`에 이미 존재 확인됨) 구조를 쓰고, 하단에
"공간으로 돌아가기" 닫기 버튼도 있는데 현재 버전엔 없다.

**원본 그대로 이식할 것.**

## 작업

### `client/src/components/home/RoomSheet.tsx` 전면 교체
```tsx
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
                <img src={product.image} alt="" />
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
```

**주의**: `term` prop과 `formatRentalPrice` 사용이 사라지고 원본처럼
`product.price`(제품 데이터의 문자열 가격 표시)를 직접 쓰는 것으로 바뀐다 —
`Product` 타입에 `price` 필드가 이미 있는지 확인할 것(있으면 그대로 사용,
없으면 `formatRentalPrice(product, term)`을 유지하고 `term` prop을 다시
추가할 것 — 타입 확인 후 판단).

### `client/src/pages/Home.tsx`의 `<RoomSheet ... />` 호출부
새 props 시그니처에 맞게 조정(`term` prop 제거 여부는 위 판단에 따름).

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
