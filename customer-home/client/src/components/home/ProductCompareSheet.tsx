import React, { useState, useEffect } from "react";
import { X, Check, ShoppingCart, Trash2, Scale } from "lucide-react";
import { getCompareProducts, removeCompareProduct, clearCompareProducts } from "@/lib/productCompare";
import { computeRentalQuote } from "../../../../shared/rentalQuote";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onClose: () => void;
  onAddToCart?: (product: any) => void;
}

export function ProductCompareSheet({ open, onClose, onAddToCart }: Props) {
  const [items, setItems] = useState<any[]>([]);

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="bg-background w-full max-w-4xl rounded-2xl shadow-2xl border overflow-hidden flex flex-col max-h-[90vh]">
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
            <button onClick={onClose} className="p-1 rounded-full hover:bg-muted text-muted-foreground">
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
                const quote36 = computeRentalQuote({ priceTable: prod.priceTable, term: 36, careType: "visit" });
                const quote60 = computeRentalQuote({ priceTable: prod.priceTable, term: 60, careType: "self" });

                return (
                  <div key={prod.id} className="border rounded-xl p-3.5 bg-card flex flex-col justify-between space-y-3 relative">
                    <button
                      onClick={() => handleRemove(prod.id)}
                      className="absolute top-2 right-2 p-1 text-muted-foreground hover:text-destructive transition-colors"
                      title="비교 삭제"
                    >
                      <Trash2 size={15} />
                    </button>

                    <div className="space-y-2">
                      <div className="aspect-square w-full rounded-lg bg-muted/40 overflow-hidden flex items-center justify-center p-2">
                        {prod.image ? (
                          <img src={prod.image} alt={prod.name} className="object-contain h-full w-full" />
                        ) : (
                          <span className="text-xs text-muted-foreground">이미지 없음</span>
                        )}
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-[10px] text-muted-foreground block">{prod.category}</span>
                        <h4 className="font-bold text-sm text-foreground line-clamp-1">{prod.name}</h4>
                        <p className="text-xs text-muted-foreground">{prod.placementLabel || prod.model || "-"}</p>
                      </div>
                    </div>

                    {/* 스펙 및 요금 표 */}
                    <div className="space-y-2 pt-2 border-t text-xs">
                      <div className="flex justify-between py-1 border-b border-muted">
                        <span className="text-muted-foreground">색상 옵션</span>
                        <span className="font-medium text-foreground">{prod.variants?.length ? `${prod.variants.length}가지 색상` : "단일 색상"}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-muted">
                        <span className="text-muted-foreground">36개월 방문</span>
                        <span className="font-bold font-mono text-foreground">{quote36 ? `월 ${quote36.monthlyFee.toLocaleString()}원` : "별도 문의"}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-muted">
                        <span className="text-muted-foreground">60개월 셀프</span>
                        <span className="font-bold font-mono text-primary">{quote60 ? `월 ${quote60.monthlyFee.toLocaleString()}원` : "별도 문의"}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-muted">
                        <span className="text-muted-foreground">제휴카드 할인 시</span>
                        <span className="font-bold font-mono text-emerald-600">{quote60 ? `월 ${quote60.monthlyAfterCard.toLocaleString()}원~` : "-"}</span>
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
      </div>
    </div>
  );
}
export default ProductCompareSheet;
