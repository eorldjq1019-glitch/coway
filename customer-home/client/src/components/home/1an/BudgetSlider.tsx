import React, { useState, useMemo } from "react";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sparkles, CreditCard, ShoppingBag, Layers, ArrowRight } from "lucide-react";
import { fillProductsByBudget, BudgetProductCandidate } from "@/lib/budgetFill";
import { formatMonthlyOrInquiry } from "@/lib/priceLabel";
import { track } from "@/lib/track";
import { toast } from "sonner";
import { useProductImageFallback } from "@/hooks/useProductImageFallback";
import { getCardDiscount } from "@/lib/cardDiscount";
import { trpc } from "@/lib/trpc";

interface Props {
  candidateProducts: BudgetProductCandidate[];
  onSelectCombination?: (products: BudgetProductCandidate[]) => void;
  channel?: "general" | "special";
  recommendedProductIds?: string[];
  pricingRules?: any;
}

export function BudgetSlider({
  candidateProducts,
  onSelectCombination,
  channel = "general",
  recommendedProductIds = [],
  pricingRules: propPricingRules,
}: Props) {
  const [budget, setBudget] = useState<number>(50000);
  const { onError } = useProductImageFallback();
  const [applyCardDiscount, setApplyCardDiscount] = useState<boolean>(false);

  const pricingQuery = trpc.pricingRules.get.useQuery(undefined, {
    staleTime: 300_000,
    enabled: !propPricingRules,
  });
  const rules = propPricingRules || pricingQuery.data;
  const cardDiscountAmount = getCardDiscount(rules, { minSpend: 300000 });

  const result = useMemo(() => {
    return fillProductsByBudget({
      budget,
      applyCardDiscount,
      cardDiscountAmount,
      channel,
      recommendedProductIds,
      candidateProducts,
    });
  }, [budget, applyCardDiscount, cardDiscountAmount, channel, recommendedProductIds, candidateProducts]);

  const handleBudgetChange = (val: number[]) => {
    const nextBudget = val[0] || 50000;
    setBudget(nextBudget);
    track("step", "budget_move", { amount: nextBudget });
  };

  const handleAddCombination = () => {
    if (result.selectedProducts.length === 0) {
      toast.error("선택된 제품 조합이 없습니다. 예산을 늘려보세요.");
      return;
    }
    track("step", "budget_add_cart", { count: result.selectedProducts.length });
    if (onSelectCombination) {
      onSelectCombination(result.selectedProducts);
    }
    toast.success(`예산 맞춤 제품 ${result.selectedProducts.length}개가 담겼습니다!`);
  };

  return (
    <div className="bg-card border rounded-2xl p-4 shadow-sm space-y-4 text-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
            <Sparkles size={15} />
          </div>
          <div>
            <h4 className="font-bold text-sm text-foreground">월 예산 맞춤 추천기</h4>
            <p className="text-[11px] text-muted-foreground">슬라이더를 움직여 예산 안의 최적 조합을 확인하세요</p>
          </div>
        </div>
        <div className="text-right">
          <span className="text-[11px] text-muted-foreground block">설정 예산</span>
          <strong className="text-sm font-bold text-primary font-mono">
            월 {budget.toLocaleString()}원
          </strong>
        </div>
      </div>

      {/* 슬라이더 컨트롤 */}
      <div className="space-y-2 pt-1">
        <Slider
          value={[budget]}
          min={10000}
          max={300000}
          step={5000}
          onValueChange={handleBudgetChange}
          className="cursor-pointer"
        />
        <div className="flex justify-between text-[11px] text-muted-foreground font-mono">
          <span>1만</span>
          <span>10만</span>
          <span>20만</span>
          <span>30만원</span>
        </div>
      </div>

      {/* 제휴카드 할인 토글 */}
      <label className="flex items-center justify-between p-2 rounded-lg bg-muted/40 border cursor-pointer hover:bg-muted/60 transition">
        <div className="flex items-center gap-2">
          <CreditCard size={14} className="text-primary" />
          <span className="font-medium text-[11px] text-foreground">제휴카드 결제 할인 적용 (-1.3만원/월)</span>
        </div>
        <input
          type="checkbox"
          checked={applyCardDiscount}
          onChange={(e) => setApplyCardDiscount(e.target.checked)}
          className="rounded text-primary focus:ring-primary h-4 w-4"
        />
      </label>

      {/* 채워진 제품 조합 결과 카드 */}
      <div className="bg-background rounded-xl p-3 border space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-bold text-foreground">
            <Layers size={13} className="text-primary" />
            <span>추천 조합 ({result.selectedProducts.length}개 제품)</span>
          </div>
          {result.savingMessage && (
            <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[11px] py-0 px-2">
              🎉 {result.savingMessage} (-{result.savedAmount.toLocaleString()}원)
            </Badge>
          )}
        </div>

        {/* 제품 썸네일 리스트 */}
        {result.selectedProducts.length > 0 ? (
          <div className="grid grid-cols-3 gap-2 pt-1">
            {result.selectedProducts.map((prod) => (
              <div
                key={prod.id}
                className="flex flex-col items-center p-2 rounded-lg bg-muted/30 border text-center transition-all duration-300"
              >
                <img
                  src={prod.image || "/products/coway_purifier.png"}
                  alt={prod.name}
                  className="w-10 h-10 object-contain mb-1"
                  onError={onError(prod.category || prod.id)}
                />
                <span className="font-bold text-[11px] text-foreground truncate w-full">
                  {prod.name}
                </span>
                <span className="text-[11px] text-muted-foreground font-mono">
                  {formatMonthlyOrInquiry(prod.monthlyFee)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center py-4 text-muted-foreground text-[11px]">
            해당 예산으로 배치 가능한 제품이 없습니다. 슬라이더를 올려보세요!
          </p>
        )}

        {/* 최종 합계 & 장바구니 담기 버튼 */}
        <div className="pt-2 border-t flex items-center justify-between">
          <div>
            <span className="text-[11px] text-muted-foreground block">예상 월 렌탈료</span>
            <div className="flex items-baseline gap-1">
              <strong className="text-sm font-bold text-foreground font-mono">
                월 {result.effectiveMonthly.toLocaleString()}원
              </strong>
              {result.discountRate > 0 && (
                <span className="text-[11px] text-muted-foreground line-through font-mono">
                  {result.baseTotal.toLocaleString()}원
                </span>
              )}
            </div>
          </div>

          <Button
            size="sm"
            onClick={handleAddCombination}
            disabled={result.selectedProducts.length === 0}
            className="h-8 text-xs font-bold gap-1.5"
          >
            <ShoppingBag size={13} /> 이 조합 담기 <ArrowRight size={12} />
          </Button>
        </div>
      </div>
    </div>
  );
}

export default BudgetSlider;
