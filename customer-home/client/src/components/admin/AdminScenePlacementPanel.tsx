import { useMemo } from "react";
import { Save, RotateCcw, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { resolveCategoryAlias } from "@shared/categoryLabels";
import { snapPercent, clampSizeScale, type SceneAnchor } from "@shared/sceneAnchorTypes";
import { SLUG_LABELS } from "./sceneAnchorEditorData";
import type { DbCatalogProduct } from "../../../../server/db/catalogTypes";

export interface AdminScenePlacementPanelProps {
  housing: string;
  slug: string;
  anchor: SceneAnchor;
  onUpdateAnchor: (patch: Partial<SceneAnchor>) => void;
  onResetAnchor: () => void;
  hasAnchorDraft: boolean;
  onSaveAnchor: () => void;
  isAnchorSaving: boolean;
  isAnchorStored: boolean;
  selectedProduct: DbCatalogProduct | null;
  onSelectProduct: (product: DbCatalogProduct | null) => void;
  productScale: number;
  onUpdateProductScale: (scale: number) => void;
  hasScaleDraft: boolean;
  onSaveProductScale: () => void;
  isScaleSaving: boolean;
  isFallbackImage: boolean;
}

export function AdminScenePlacementPanel({
  housing,
  slug,
  anchor,
  onUpdateAnchor,
  onResetAnchor,
  hasAnchorDraft,
  onSaveAnchor,
  isAnchorSaving,
  isAnchorStored,
  selectedProduct,
  onSelectProduct,
  productScale,
  onUpdateProductScale,
  hasScaleDraft,
  onSaveProductScale,
  isScaleSaving,
  isFallbackImage,
}: AdminScenePlacementPanelProps) {
  const productsQuery = trpc.products.adminList.useQuery(undefined, { staleTime: 30_000 });
  const catLabel = SLUG_LABELS[slug] || slug;

  const categoryProducts = useMemo(() => {
    const list = productsQuery.data ?? [];
    return list.filter((p) => {
      const resolvedCat = resolveCategoryAlias(p.category);
      return resolvedCat === catLabel || resolvedCat === slug || p.category === slug || p.category === catLabel;
    });
  }, [productsQuery.data, slug, catLabel]);

  const handleProductSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    if (!id) {
      onSelectProduct(null);
      return;
    }
    const found = categoryProducts.find((p) => p.id === id) ?? null;
    onSelectProduct(found);
  };

  return (
    <aside className="anchor-editor-panel">
      <div className="panel-section">
        <label className="panel-field">
          <span className="panel-field-title">테스트 제품 선택</span>
          <select value={selectedProduct?.id ?? ""} onChange={handleProductSelect} className="panel-select">
            <option value="">-- 카테고리 대표 이미지 --</option>
            {categoryProducts.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.model})</option>
            ))}
          </select>
        </label>
        {isFallbackImage && (
          <p className="panel-notice-inline"><Info size={13} /> 전용 누끼가 없어 카테고리 대표 이미지로 표시 중입니다.</p>
        )}
      </div>

      <div className="panel-section">
        <div className="panel-heading"><strong>카테고리 공용 앵커</strong><small>모든 제품 공통</small></div>
        <div className="panel-slider-row">
          <div className="panel-slider-label"><span>가로 위치</span><span>{anchor.centerX}%</span></div>
          <div className="panel-slider-inputs">
            <input type="range" min={2} max={98} step={0.5} value={anchor.centerX}
              onChange={(e) => onUpdateAnchor({ centerX: snapPercent(Number(e.target.value)) })} />
            <Input type="number" min={2} max={98} step={0.5} value={anchor.centerX}
              onChange={(e) => onUpdateAnchor({ centerX: snapPercent(Number(e.target.value)) })} className="panel-num-input" />
          </div>
        </div>

        <div className="panel-slider-row">
          <div className="panel-slider-label"><span>바닥 높이</span><span>{anchor.bottomY}%</span></div>
          <div className="panel-slider-inputs">
            <input type="range" min={20} max={98} step={0.5} value={anchor.bottomY}
              onChange={(e) => onUpdateAnchor({ bottomY: snapPercent(Number(e.target.value)) })} />
            <Input type="number" min={20} max={98} step={0.5} value={anchor.bottomY}
              onChange={(e) => onUpdateAnchor({ bottomY: snapPercent(Number(e.target.value)) })} className="panel-num-input" />
          </div>
        </div>

        <div className="panel-slider-row">
          <div className="panel-slider-label"><span>기준 크기</span><span>{anchor.widthPct}%</span></div>
          <div className="panel-slider-inputs">
            <input type="range" min={5} max={80} step={0.5} value={anchor.widthPct}
              onChange={(e) => onUpdateAnchor({ widthPct: snapPercent(Number(e.target.value)) })} />
            <Input type="number" min={5} max={80} step={0.5} value={anchor.widthPct}
              onChange={(e) => onUpdateAnchor({ widthPct: snapPercent(Number(e.target.value)) })} className="panel-num-input" />
          </div>
        </div>

        <div className="panel-actions-block">
          <div className="panel-action-btns">
            <Button type="button" variant="outline" size="sm" onClick={onResetAnchor} disabled={!hasAnchorDraft}>
              <RotateCcw size={13} /> 되돌리기
            </Button>
            <Button type="button" size="sm" onClick={onSaveAnchor} disabled={!hasAnchorDraft || isAnchorSaving}>
              <Save size={13} /> {isAnchorSaving ? "저장 중" : "앵커 저장 (이 카테고리 전체)"}
            </Button>
          </div>
          <small className="panel-action-desc">이 주거형·카테고리의 모든 제품 기본 위치·크기가 함께 변경됩니다.</small>
        </div>
      </div>

      <div className="panel-section">
        <div className="panel-heading"><strong>제품 개별 배율 (sizeScale)</strong><small>여백 보정</small></div>
        <div className="panel-slider-row">
          <div className="panel-slider-label"><span>크기 배율</span><span>{productScale.toFixed(2)}x</span></div>
          <div className="panel-slider-inputs">
            <input type="range" min={0.5} max={2.0} step={0.05} value={productScale}
              disabled={!selectedProduct}
              onChange={(e) => onUpdateProductScale(clampSizeScale(Number(e.target.value)))} />
            <Input type="number" min={0.5} max={2.0} step={0.05} value={productScale}
              disabled={!selectedProduct}
              onChange={(e) => onUpdateProductScale(clampSizeScale(Number(e.target.value)))} className="panel-num-input" />
          </div>
        </div>

        <div className="panel-actions-block">
          <Button type="button" size="sm" variant="secondary" className="w-full" onClick={onSaveProductScale} disabled={!selectedProduct || !hasScaleDraft || isScaleSaving}>
            <Save size={13} /> {isScaleSaving ? "저장 중" : "이 제품 크기 저장"}
          </Button>
          <small className="panel-action-desc">선택한 제품의 누끼 여백 편차 배율만 단독 저장됩니다.</small>
        </div>
      </div>

      <div className="panel-readout-footer">
        <small className="anchor-key-readout">{housing}-{slug} · {isAnchorStored ? "저장된 값 사용 중" : "기본값 사용 중"}</small>
      </div>
    </aside>
  );
}
