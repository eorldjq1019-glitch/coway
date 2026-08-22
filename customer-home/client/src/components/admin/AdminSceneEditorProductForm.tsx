import { Copy, Trash2, Undo2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import type { CatalogBreakpoint, CatalogProduct } from "@/lib/adminCatalog";

const breakpointLabels: Record<CatalogBreakpoint, string> = { desktop: "데스크톱", tablet: "태블릿", mobile: "모바일" };
const rentalTerms = ["3년", "5년", "7년", "9년"] as const;

interface Props {
  selected: CatalogProduct;
  tagsQueryData?: Array<{ id: string; slug: string; label: string; active: number }>;
  breakpoint: CatalogBreakpoint;
  updateProduct: (productId: string, updater: (product: CatalogProduct) => void) => void;
  duplicateProduct: (productId: string) => void;
  removeProduct: (productId: string) => void;
}

export function AdminSceneEditorProductForm({
  selected,
  tagsQueryData,
  breakpoint,
  updateProduct,
  duplicateProduct,
  removeProduct,
}: Props) {
  return (
    <div className="admin-product-form">
      <div className="admin-form-heading">
        <span>선택 제품 편집</span>
        <div className="admin-form-actions">
          <button onClick={() => duplicateProduct(selected.id)} aria-label="제품 복제" title="같은 카테고리의 새 모델로 복제">
            <Copy size={15} />
          </button>
          <button onClick={() => removeProduct(selected.id)} aria-label="제품 삭제">
            <Trash2 size={15} />
          </button>
        </div>
      </div>
      <label>
        제품명
        <Input value={selected.name} onChange={(event) => updateProduct(selected.id, (product) => { product.name = event.target.value; })} />
      </label>
      <label>
        카테고리
        <Input value={selected.category} onChange={(event) => updateProduct(selected.id, (product) => { product.category = event.target.value; })} />
      </label>
      <label>
        모델명
        <Input value={selected.model} onChange={(event) => updateProduct(selected.id, (product) => { product.model = event.target.value; })} placeholder="제품 모델명" />
      </label>
      <label>
        제조사 모델번호
        <Input value={selected.manufacturerModelNumber ?? ""} onChange={(event) => updateProduct(selected.id, (product) => { product.manufacturerModelNumber = event.target.value; })} placeholder="예: AP-1234" />
      </label>
      <label>
        소비전력
        <div className="admin-power-input">
          <Input type="number" min={0} value={selected.powerValue ?? ""} onChange={(event) => updateProduct(selected.id, (product) => { product.powerValue = event.target.value === "" ? undefined : Number(event.target.value); product.powerConsumption = undefined; })} placeholder="예: 45" />
          <select aria-label="소비전력 단위" value={selected.powerUnit ?? "W"} onChange={(event) => updateProduct(selected.id, (product) => { product.powerUnit = event.target.value as "W" | "kWh/월" | "kWh/년"; product.powerConsumption = undefined; })}>
            <option value="W">W</option>
            <option value="kWh/월">kWh/월</option>
            <option value="kWh/년">kWh/년</option>
          </select>
        </div>
        <small>숫자와 단위를 분리해 입력하면 비교 정렬에 사용됩니다.</small>
      </label>
      <label>
        설치 조건
        <Input value={selected.installationConditions ?? ""} onChange={(event) => updateProduct(selected.id, (product) => { product.installationConditions = event.target.value; })} placeholder="예: 배수 호스 연결 필요" />
      </label>
      <label>
        비교 카드 배지
        <select value={selected.badge ?? "없음"} onChange={(event) => updateProduct(selected.id, (product) => { product.badge = event.target.value === "없음" ? undefined : (event.target.value as "추천" | "베스트"); })}>
          <option value="없음">배지 없음</option>
          <option value="추천">추천</option>
          <option value="베스트">베스트</option>
        </select>
      </label>
      <label>
        상세 설명
        <Input value={selected.description ?? ""} onChange={(event) => updateProduct(selected.id, (product) => { product.description = event.target.value; })} placeholder="사용자 상세 패널에 표시할 설명" />
      </label>
      <div className="admin-tag-selector">
        <span>운영 태그</span>
        <div>
          {(tagsQueryData ?? []).filter((tag) => tag.active).map((tag) => (
            <button type="button" key={tag.id} className={cn("admin-tag-option", selected.tags?.includes(tag.slug) && "is-selected")} onClick={() => updateProduct(selected.id, (product) => { const current = new Set(product.tags ?? []); if (current.has(tag.slug)) current.delete(tag.slug); else current.add(tag.slug); product.tags = Array.from(current); })}>
              {tag.label}
            </button>
          ))}
        </div>
        {!tagsQueryData?.length && <small>태그 사전에서 먼저 운영 태그를 등록하세요.</small>}
      </div>
      <section className="admin-rental-plan-editor">
        <div className="admin-rental-plan-heading">
          <span>렌탈 기간별 월 요금</span>
          <small>같은 카테고리의 여러 모델도 제품 추가로 등록할 수 있습니다.</small>
        </div>
        {rentalTerms.map((term) => (
          <label key={term}>
            <span>{term}</span>
            <Input type="number" min={0} value={selected.rentalPlans?.[term] ?? selected.monthlyFee} onChange={(event) => updateProduct(selected.id, (product) => { const rentalPlans = { ...(product.rentalPlans ?? {}), [term]: Number(event.target.value) }; product.rentalPlans = rentalPlans; if (term === "5년") product.monthlyFee = Number(event.target.value); })} />
          </label>
        ))}
      </section>
      <label className="admin-toggle-row">
        <span>사용자 화면 노출</span>
        <button className={cn("admin-toggle", selected.visible && "is-on")} onClick={() => updateProduct(selected.id, (product) => { product.visible = !product.visible; })}>
          <i />
        </button>
      </label>
      <Separator />
      <div className="admin-selected-hint">
        <Undo2 size={15} />
        <span>마커를 드래그하면 현재 {breakpointLabels[breakpoint]} 좌표에 반영됩니다.</span>
      </div>
    </div>
  );
}
