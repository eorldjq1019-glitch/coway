import React, { type CSSProperties } from "react";
import { ArrowUpRight, Check, Maximize2, Minimize2, Plus, RotateCcw, Sparkles, X } from "lucide-react";
import { Product, getRentalFee, formatRentalPrice } from "./types";

interface ProductDetailPanelProps {
  focusedProduct: Product | null;
  selectedIds: string[];
  term: string;
  badgeFilter: "all" | "추천" | "베스트";
  onBadgeFilterChange: (filter: "all" | "추천" | "베스트") => void;
  compareSort: "default" | "price-asc" | "price-desc" | "power-asc" | "power-desc";
  onCompareSortChange: (sort: "default" | "price-asc" | "price-desc" | "power-asc" | "power-desc") => void;
  sortedComparableProducts: Product[];
  panelOffset: { x: number; y: number };
  panelScale: number;
  panelSize: { width: number; height: number };
  isPanelDragging: boolean;
  onBeginPanelDrag: (e: React.PointerEvent<HTMLDivElement>) => void;
  onUpdatePanelDrag: (e: React.PointerEvent<HTMLDivElement>) => void;
  onEndPanelDrag: () => void;
  onBeginPanelResize: (e: React.PointerEvent<HTMLDivElement>) => void;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onResetPanel: () => void;
  onToggleProduct: (product: Product) => void;
  onClosePanel: () => void;
}

export function ProductDetailPanel({
  focusedProduct,
  selectedIds,
  term,
  badgeFilter,
  onBadgeFilterChange,
  compareSort,
  onCompareSortChange,
  sortedComparableProducts,
  panelOffset,
  panelScale,
  panelSize,
  isPanelDragging,
  onBeginPanelDrag,
  onUpdatePanelDrag,
  onEndPanelDrag,
  onBeginPanelResize,
  onZoomOut,
  onZoomIn,
  onResetPanel,
  onToggleProduct,
  onClosePanel,
}: ProductDetailPanelProps) {
  if (!focusedProduct) return null;

  const isFocusedSelected = selectedIds.includes(focusedProduct.id);
  const panelStyle = {
    "--panel-offset-x": `${panelOffset.x}px`,
    "--panel-offset-y": `${panelOffset.y}px`,
    "--panel-scale": panelScale,
    "--panel-width": panelSize.width ? `${panelSize.width}px` : undefined,
    "--panel-height": panelSize.height ? `${panelSize.height}px` : undefined,
  } as CSSProperties;

  const formatPower = (product: Product) =>
    product.powerValue !== undefined && product.powerUnit
      ? `${product.powerValue.toLocaleString("ko-KR")}${product.powerUnit}`
      : product.powerConsumption;

  return (
    <aside
      className={`rental-panel panel-interactive is-open ${
        Number.parseFloat(focusedProduct.position.left) >= 60 ? "panel-left" : ""
      } ${isPanelDragging ? "is-dragging" : ""}`}
      style={panelStyle}
      aria-label="선택 제품 상세 정보"
    >
      <div
        className="panel-head"
        role="group"
        aria-label="헤더를 드래그해서 제품 설계 보드 이동"
        onPointerDown={onBeginPanelDrag}
        onPointerMove={onUpdatePanelDrag}
        onPointerUp={onEndPanelDrag}
        onPointerCancel={onEndPanelDrag}
      >
        <div className="panel-drag-handle">
          <span className="panel-kicker"><Sparkles size={14} /> 제품 설계 보드</span>
        </div>
        <div className="panel-head-actions" onPointerDown={(event) => { event.stopPropagation(); }}>
          <button type="button" onClick={(event) => { event.stopPropagation(); onZoomOut(); }} aria-label="제품 설계 보드 축소"><Minimize2 size={15} /></button>
          <button type="button" onClick={(event) => { event.stopPropagation(); onZoomIn(); }} aria-label="제품 설계 보드 확대"><Maximize2 size={15} /></button>
          <button type="button" onClick={(event) => { event.stopPropagation(); onResetPanel(); }} aria-label="제품 설계 보드 위치와 크기 초기화"><RotateCcw size={15} /></button>
          <button type="button" onClick={(event) => { event.stopPropagation(); onClosePanel(); }} aria-label="제품 정보 닫기"><X size={17} /></button>
        </div>
      </div>

      <div className="panel-header">
        <div>
          <span className="panel-kicker">{focusedProduct.category}</span>
          <h2>{focusedProduct.name}</h2>
          <small>{focusedProduct.model}</small>
        </div>
      </div>

      <div className="panel-body">
        <div className="panel-media">
          <img src={focusedProduct.image} alt={focusedProduct.name} />
          {focusedProduct.badge && <span className="panel-badge">{focusedProduct.badge}</span>}
        </div>

        <div className="panel-specs">
          <span><small>주요 기능</small><b>{focusedProduct.specs[0]}</b></span>
          <span><small>공간 케어</small><b>{focusedProduct.specs[1]}</b></span>
          {formatPower(focusedProduct) && (
            <span><small>소비전력</small><b>{formatPower(focusedProduct)}</b></span>
          )}
          {focusedProduct.installationConditions && (
            <span><small>설치 조건</small><b>{focusedProduct.installationConditions}</b></span>
          )}
        </div>

        <div className="panel-pricing">
          <div>
            <small>{term} 약정 기준</small>
            <b>{formatRentalPrice(focusedProduct, term)}</b>
          </div>
          <button
            className={`panel-toggle ${isFocusedSelected ? "selected" : ""}`}
            onClick={() => onToggleProduct(focusedProduct)}
          >
            {isFocusedSelected ? <Check size={14} /> : <Plus size={14} />}
            <span>{isFocusedSelected ? "선택 해제" : "내 플랜에 담기"}</span>
          </button>
        </div>

        {sortedComparableProducts.length > 1 && (
          <section className="panel-compare-block">
            <div className="compare-header">
              <span>동일 카테고리 비교</span>
              <div className="compare-controls">
                <select
                  value={badgeFilter}
                  onChange={(e) => onBadgeFilterChange(e.target.value as any)}
                  aria-label="배지 필터"
                >
                  <option value="all">전체 배지</option>
                  <option value="추천">추천</option>
                  <option value="베스트">베스트</option>
                </select>
                <select
                  value={compareSort}
                  onChange={(e) => onCompareSortChange(e.target.value as any)}
                  aria-label="비교 정렬"
                >
                  <option value="default">기본순</option>
                  <option value="price-asc">낮은 가격순</option>
                  <option value="price-desc">높은 가격순</option>
                </select>
              </div>
            </div>

            <div className="compare-list">
              {sortedComparableProducts.map((product) => (
                <div
                  key={product.id}
                  className={`compare-item ${product.id === focusedProduct.id ? "current" : ""}`}
                >
                  <img src={product.image} alt="" />
                  <span>
                    <b>{product.name}</b>
                    <small>{formatRentalPrice(product, term)}</small>
                  </span>
                  <button
                    onClick={() => onToggleProduct(product)}
                    className={selectedIds.includes(product.id) ? "selected" : ""}
                  >
                    {selectedIds.includes(product.id) ? "담김" : "담기"}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <div
        className="panel-resize-handle"
        onPointerDown={onBeginPanelResize}
        onPointerMove={onUpdatePanelDrag}
        onPointerUp={onEndPanelDrag}
        onPointerCancel={onEndPanelDrag}
        role="slider"
        aria-label="제품 설계 보드 크기 조절"
        aria-valuemin={260}
        aria-valuemax={560}
      />
    </aside>
  );
}
