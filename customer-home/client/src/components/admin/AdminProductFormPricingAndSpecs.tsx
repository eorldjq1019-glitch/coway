import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { ProductFormData } from "./AdminProductFormTypes";
import { hasPriceCells, resolveMonthlyFee, deriveRentalPlans } from "@/lib/productFormFee";
import { useI18n } from "@/lib/i18n/useI18n";
import { formatWon } from "@/lib/formatMoney";
import { WonHint } from "@/components/admin/WonHint";

interface Props {
  formData: ProductFormData;
  update: <K extends keyof ProductFormData>(key: K, value: ProductFormData[K]) => void;
  onNavigatePriceTable?: () => void;
  disabled?: boolean;
}

export function AdminProductFormPricingAndSpecs({ formData, update, onNavigatePriceTable, disabled = false }: Props) {
  const { t } = useI18n();
  const priced = hasPriceCells(formData.priceTable);
  const derivedPlans = priced ? deriveRentalPlans(formData.priceTable) : {};
  const minFee = resolveMonthlyFee(formData.priceTable, formData.monthlyFee);
  const termCount = formData.priceTable?.terms?.length ?? 0;
  const careCount = formData.priceTable?.careTypes?.length ?? 0;

  return (
    <>
      <section className="form-section">
        <h4>렌탈 요금 체계 (원/월)</h4>
        {disabled && (
          <p className="text-xs text-amber-600 font-medium mb-2">가격은 대표만 바꿀 수 있습니다.</p>
        )}
        {priced ? (
          <div className="space-y-3 p-4 bg-muted/30 border rounded-lg">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-foreground">
                {t("admin.productForm.priceSummary", {
                  fee: minFee.toLocaleString(),
                  termCount,
                  careCount,
                }) || `가격표 기준 최저 ${minFee.toLocaleString()}원/월 · 약정 ${termCount}종 · 관리 방식 ${careCount}종`}
              </span>
              {onNavigatePriceTable && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onNavigatePriceTable}
                  disabled={disabled}
                >
                  {t("admin.productForm.editInPriceTable") || "가격표 탭에서 수정"}
                </Button>
              )}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {Object.entries(derivedPlans).map(([term, fee]) => (
                <span
                  key={term}
                  className="px-2.5 py-1 bg-background border rounded text-xs font-medium text-foreground"
                >
                  {term}: {formatWon(fee)}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="form-row-2">
              <label>
                <span>기본 월 렌탈료 *</span>
                <Input
                  type="number"
                  value={formData.monthlyFee}
                  onChange={(e) => update("monthlyFee", e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="31900"
                  required
                  disabled={disabled}
                />
                <WonHint value={formData.monthlyFee} />
              </label>
              <label>
                <span>3년 약정 요금</span>
                <Input
                  type="number"
                  value={formData.plan3}
                  onChange={(e) => update("plan3", e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="선택 입력"
                  disabled={disabled}
                />
                <WonHint value={formData.plan3} />
              </label>
            </div>
            <div className="form-row-3">
              <label>
                <span>5년 약정 요금</span>
                <Input
                  type="number"
                  value={formData.plan5}
                  onChange={(e) => update("plan5", e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="선택 입력"
                  disabled={disabled}
                />
                <WonHint value={formData.plan5} />
              </label>
              <label>
                <span>6년 약정 요금</span>
                <Input
                  type="number"
                  value={formData.plan6}
                  onChange={(e) => update("plan6", e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="선택 입력"
                  disabled={disabled}
                />
                <WonHint value={formData.plan6} />
              </label>
              <label>
                <span>7년 약정 요금</span>
                <Input
                  type="number"
                  value={formData.plan7}
                  onChange={(e) => update("plan7", e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder="선택 입력"
                  disabled={disabled}
                />
                <WonHint value={formData.plan7} />
              </label>
            </div>
          </>
        )}
      </section>

      <section className="form-section">
        <h4>스펙 & 부가설명</h4>
        <div className="form-row-2">
          <label>
            <span>핵심 스펙 1</span>
            <Input value={formData.spec1} onChange={(e) => update("spec1", e.target.value)} placeholder="예: 가로 18cm 초슬림" />
          </label>
          <label>
            <span>핵심 스펙 2</span>
            <Input value={formData.spec2} onChange={(e) => update("spec2", e.target.value)} placeholder="예: 100℃ 초고온수 맞춤 추출" />
          </label>
        </div>
        <label>
          <span>상세 설명</span>
          <textarea
            className="product-textarea"
            value={formData.description}
            onChange={(e) => update("description", e.target.value)}
            placeholder="제품의 상세 특징과 혜택을 입력하세요."
            rows={3}
          />
        </label>
      </section>
    </>
  );
}
