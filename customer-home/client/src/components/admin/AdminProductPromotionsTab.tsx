import { useState } from "react";
import { ymdKst } from "@shared/kst";
import { Plus, Trash2, Tag, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Promotion } from "../../../../shared/pricing";

interface Props {
  promotions: Promotion[];
  onChange: (promotions: Promotion[]) => void;
  disabled?: boolean;
}

export function AdminProductPromotionsTab({ promotions, onChange, disabled = false }: Props) {
  const now = new Date();

  const addPromo = () => {
    if (disabled) return;
    const newPromo: Promotion = {
      id: `promo_${Date.now()}`,
      label: "신규 프로모션",
      kind: "flatDiscountMonths",
      terms: [36, 60, 72, 84],
      channels: ["general"],
      amount: 2000,
      from: ymdKst(now),
      to: ymdKst(new Date(Date.now() + 30 * 86400000)),
    };
    onChange([...promotions, newPromo]);
  };

  const removePromo = (id: string) => {
    if (disabled) return;
    onChange(promotions.filter((p) => p.id !== id));
  };

  const updatePromo = (id: string, patch: Partial<Promotion>) => {
    if (disabled) return;
    onChange(promotions.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  return (
    <div className="space-y-6">
      {disabled && (
        <p className="text-xs text-amber-600 font-medium">가격은 대표만 바꿀 수 있습니다.</p>
      )}
      <div className="flex items-center justify-between border-b pb-3">
        <div>
          <h3 className="text-base font-semibold text-foreground">개별 제품 프로모션</h3>
          <p className="text-xs text-muted-foreground">
            특정 기간 동안 추가 할인 또는 면제 혜택을 제공합니다.
          </p>
        </div>
        <Button size="sm" onClick={addPromo} className="gap-1.5" disabled={disabled}>
          <Plus className="w-4 h-4" /> 프로모션 추가
        </Button>
      </div>

      {promotions.length === 0 ? (
        <div className="p-8 text-center border rounded-lg bg-muted/20 text-xs text-muted-foreground">
          <Tag className="w-6 h-6 mx-auto mb-2 opacity-50" />
          등록된 개별 프로모션이 없습니다.
        </div>
      ) : (
        <div className="space-y-4">
          {promotions.map((promo) => {
            const isExpired = promo.to ? new Date(promo.to) < now : false;

            return (
              <div
                key={promo.id}
                className={`p-4 border rounded-lg bg-card space-y-3 ${
                  isExpired ? "opacity-60 bg-muted/30 border-dashed" : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Input
                      value={promo.label}
                      onChange={(e) => updatePromo(promo.id, { label: e.target.value })}
                      className="font-medium text-sm h-8 w-60"
                      placeholder="프로모션명"
                      disabled={disabled}
                    />
                    {isExpired && (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-destructive/10 text-destructive flex items-center gap-1 font-bold">
                        <AlertTriangle className="w-3 h-3" /> 만료됨
                      </span>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive h-7 w-7 p-0"
                    onClick={() => removePromo(promo.id)}
                    disabled={disabled}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <div>
                    <Label className="text-[10px] text-muted-foreground">할인 유형</Label>
                    <select
                      value={promo.kind}
                      onChange={(e) => updatePromo(promo.id, { kind: e.target.value as any })}
                      className="w-full h-8 mt-1 rounded-md border border-input bg-background px-2 text-xs"
                      disabled={disabled}
                    >
                      <option value="flatDiscountMonths">월 정액 할인</option>
                      <option value="halfPriceMonths">반값 개월 혜택</option>
                      <option value="registrationWaived">등록비 면제</option>
                      <option value="installWaived">설치비 면제</option>
                    </select>
                  </div>
                  <div>
                    <Label className="text-[10px] text-muted-foreground">할인 금액/개월수</Label>
                    <Input
                      type="number"
                      value={promo.amount || promo.months || 0}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10) || 0;
                        updatePromo(promo.id, promo.kind === "halfPriceMonths" ? { months: val } : { amount: val });
                      }}
                      className="h-8 mt-1 text-xs"
                      disabled={disabled}
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] text-muted-foreground">시작일</Label>
                    <Input
                      type="date"
                      value={promo.from?.slice(0, 10) || ""}
                      onChange={(e) => updatePromo(promo.id, { from: e.target.value })}
                      className="h-8 mt-1 text-xs"
                      disabled={disabled}
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] text-muted-foreground">종료일</Label>
                    <Input
                      type="date"
                      value={promo.to?.slice(0, 10) || ""}
                      onChange={(e) => updatePromo(promo.id, { to: e.target.value })}
                      className="h-8 mt-1 text-xs"
                      disabled={disabled}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
