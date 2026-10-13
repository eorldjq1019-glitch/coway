import { Input } from "@/components/ui/input";
import type { ProductFormData } from "./AdminProductFormTypes";
import { hasPriceCells } from "@/lib/productFormFee";
import { PRODUCT_FORM_TEXT } from "@/lib/productFormText";
import { AdminProductTagPicker } from "./AdminProductTagPicker";

interface Props {
  formData: ProductFormData;
  update: <K extends keyof ProductFormData>(key: K, value: ProductFormData[K]) => void;
}

export function AdminProductFormPricingAndSpecs({ formData, update }: Props) {
  const priced = hasPriceCells(formData.priceTable);
  return (
    <>
      <section className="form-section">
        <h4>렌탈 요금 체계 (원/월)</h4>
        <div className="form-row-2">
          <label>
            <span>기본 월 렌탈료 *</span>
            {priced && <span className="text-[11px] text-[var(--admin-text-muted)]">{PRODUCT_FORM_TEXT.feeFromTable}</span>}
            <Input
              type="number"
              value={formData.monthlyFee}
              onChange={(e) => update("monthlyFee", e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="31900"
              disabled={priced}
              required={!priced}
            />
          </label>
          <label>
            <span>3년 약정 요금</span>
            <Input
              type="number"
              value={formData.plan3}
              onChange={(e) => update("plan3", e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="선택 입력"
            />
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
            />
          </label>
          <label>
            <span>7년 약정 요금</span>
            <Input
              type="number"
              value={formData.plan7}
              onChange={(e) => update("plan7", e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="선택 입력"
            />
          </label>
          <label>
            <span>9년 약정 요금</span>
            <Input
              type="number"
              value={formData.plan9}
              onChange={(e) => update("plan9", e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="선택 입력"
            />
          </label>
        </div>
      </section>

      <section className="form-section">
        <h4>스펙 & 태그 & 부가설명</h4>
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
          <span>운영 태그</span>
          <AdminProductTagPicker value={formData.tags} onChange={(v) => update("tags", v)} />
        </label>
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
