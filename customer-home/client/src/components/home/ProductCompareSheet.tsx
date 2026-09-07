import React, { useState, useEffect } from "react";
import { X, Check, ShoppingCart, Trash2, Scale } from "lucide-react";
import { getCompareProducts, removeCompareProduct, clearCompareProducts } from "@/lib/productCompare";
import { computeRentalQuote } from "../../../../shared/rentalQuote";
import { formatWon } from "@/lib/formatMoney";
import { useProductImageFallback } from "@/hooks/useProductImageFallback";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onClose: () => void;
  onAddToCart?: (product: any) => void;
}

export function ProductCompareSheet({ open, onClose, onAddToCart }: Props) {
  const [items, setItems] = useState<any[]>([]);
  const { onError } = useProductImageFallback();

  const reloadItems = () => setItems(getCompareProducts());

  useEffect(() => {
    if (open) reloadItems();
  }, [open]);

  if (!open) return null;

  const handleRemove = (id: string) => {
    const next = removeCompareProduct(id);
    setItems(next);
    toast.success("비교 목록에서 제외했습니다.");
  };

  const handleAddToCart = (product: any) => {
    onAddToCart?.(product);
    toast.success(`${product.name} 상품을 플랜에 담았습니다.`);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden max-h-[90vh] flex flex-col rounded-2xl">
        <DialogTitle className="sr-only">모델 비교표</DialogTitle>
        <DialogDescription className="sr-only">선택한 모델의 사양과 요금을 비교합니다.</DialogDescription>
        {/* 헤더 */}
        <div className="p-4 border-b flex items-center justify-between bg-card">
          <div className="flex items-center gap-2">
            <Scale className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-base text-foreground">모델 비교표 ({items.length}/3)</h3>
          </div>
          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => { clearCompareProducts(); setItems([]); }} className="h-8 text-xs text-muted-foreground">
                전체 비우기
              </Button>
            )}
            <button onClick={onClose} aria-label="닫기" className="p-1 rounded-full hover:bg-muted text-muted-foreground">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* 바디: 빈 화면 or 비교 그리드 */}
        <div className="p-4 overflow-y-auto flex-1">
          {items.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground space-y-2">
              <p className="text-sm">비교할 상품이 없습니다.</p>
              <p className="text-xs">제품 상세 화면에서 '비교에 추가' 버튼을 눌러보세요. (동일 카테고리 최대 3개)</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {items.map((prod) => {
                const quote36 = prod.priceTable?.cells?.length
                  ? computeRentalQuote({ priceTable: prod.priceTable, term: 36, careType: "visit" })
                  : null;
                const quote60 = prod.priceTable?.cells?.length
                  ? computeRentalQuote({ priceTable: prod.priceTable, term: 60, careType: "self" })
                  : null;

                return (
                  <div key={prod.id} className="border rounded-xl p-3.5 bg-card flex flex-col justify-between space-y-3 relative group">
                    <button
                      onClick={() => handleRemove(prod.id)}
                      className="absolute top-2.5 right-2.5 p-1 text-muted-foreground hover:text-destructive rounded-md hover:bg-muted"
                      title="비교에서 제거"
                      aria-label="비교에서 제거"
                    >
                      <Trash2 size={14} />
                    </button>

                    <div className="space-y-2">
                      <div className="h-32 bg-muted/30 rounded-lg flex items-center justify-center p-2">
                        <img
                          src={prod.image}
                          alt={prod.name}
                          className="max-h-full max-w-full object-contain"
                          onError={onError(prod.category || prod.id)}
                        />
                      </div>
                      <div>
                        <span className="text-[11px] text-muted-foreground font-medium">{prod.placementLabel || prod.category}</span>
                        <h4 className="font-bold text-sm text-foreground leading-tight line-clamp-1">{prod.name}</h4>
                        <p className="text-[11px] text-muted-foreground line-clamp-1">{prod.model}</p>
                      </div>
                    </div>

                    {/* 사양 비교 테이블 */}
                    <div className="text-[11px] space-y-1.5 bg-muted/20 p-2.5 rounded-lg">
                      <div className="flex justify-between py-1 border-b border-muted">
                        <span className="text-muted-foreground">사이즈/규격</span>
                        <span className="font-medium text-foreground">{prod.size || "표준"}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-muted">
                        <span className="text-muted-foreground">주요 사양</span>
                        <span className="font-medium text-foreground text-right max-w-[150px] truncate">{prod.specs?.[0] || "-"}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-muted">
                        <span className="text-muted-foreground">36개월 방문</span>
                        <span className="font-bold font-mono text-foreground">{formatWon(quote36?.monthlyFee, { inquiryLabel: "별도 문의" })}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-muted">
                        <span className="text-muted-foreground">60개월 셀프</span>
                        <span className="font-bold font-mono text-primary">{formatWon(quote60?.monthlyFee, { inquiryLabel: "별도 문의" })}</span>
                      </div>
                    </div>

                    <Button onClick={() => handleAddToCart(prod)} className="w-full text-xs h-8 gap-1.5 font-bold">
                      <ShoppingCart size={13} /> 바로 장바구니 담기
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
export default ProductCompareSheet;
