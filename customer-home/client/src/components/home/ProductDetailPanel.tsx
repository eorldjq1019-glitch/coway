import React, { useState, type CSSProperties } from "react";
import { ArrowUpRight, Check, ChevronDown, GripVertical, Heart, House, Maximize2, Minimize2, Plus, RotateCcw, Sparkles, X } from "lucide-react";
import { Product, getRentalFee, formatRentalPrice, terms, budgets, summaryRoomLabels } from "./types";

interface ProductDetailPanelProps {
  focusedProduct: Product | null; isWishlisted: boolean; onToggleWishlist: () => void;
  selectedIds: string[]; term: string; budget: string;
  onTermChange: (term: string) => void; onBudgetChange: (budget: string) => void;
  products: Product[]; onSelectCompareProduct: (id: string) => void;
  badgeFilter: "all" | "추천" | "베스트"; onBadgeFilterChange: (filter: "all" | "추천" | "베스트") => void;
  compareSort: "default" | "price-asc" | "price-desc" | "power-asc" | "power-desc";
  onCompareSortChange: (sort: "default" | "price-asc" | "price-desc" | "power-asc" | "power-desc") => void;
  sortedComparableProducts: Product[]; panelOffset: { x: number; y: number };
  panelScale: number; panelSize: { width: number; height: number }; isPanelDragging: boolean;
  onBeginPanelDrag: (e: React.PointerEvent<HTMLDivElement>) => void;
  onUpdatePanelDrag: (e: React.PointerEvent<HTMLDivElement>) => void;
  onEndPanelDrag: () => void; onBeginPanelResize: (e: React.PointerEvent<HTMLDivElement>) => void;
  onZoomOut: () => void; onZoomIn: () => void; onResetPanel: () => void;
  onToggleProduct: (product: Product) => void; onClosePanel: () => void;
}

export function ProductDetailPanel({
  focusedProduct, isWishlisted, onToggleWishlist, selectedIds, term, budget, onTermChange, onBudgetChange, products,
  onSelectCompareProduct, badgeFilter, onBadgeFilterChange, compareSort, onCompareSortChange,
  sortedComparableProducts, panelOffset, panelScale, panelSize, isPanelDragging,
  onBeginPanelDrag, onUpdatePanelDrag, onEndPanelDrag, onBeginPanelResize, onZoomOut,
  onZoomIn, onResetPanel, onToggleProduct, onClosePanel,
}: ProductDetailPanelProps) {
  if (!focusedProduct) return null;

  const [expandedCompareId, setExpandedCompareId] = useState<string | null>(null);

  const isFocusedSelected = selectedIds.includes(focusedProduct.id);
  const panelStyle = {
    "--panel-x": `${panelOffset.x}px`,
    "--panel-y": `${panelOffset.y}px`,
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
        onLostPointerCapture={onEndPanelDrag}
      >
        <div className="panel-drag-handle">
          <span className="panel-kicker"><Sparkles size={14} /> 제품 설계 보드 <GripVertical size={13} className="panel-grip-icon" /></span>
        </div>
        <div className="panel-head-actions" onPointerDown={(event) => { event.stopPropagation(); onEndPanelDrag(); }}>
          <button type="button" onClick={(event) => { event.stopPropagation(); onZoomOut(); }} aria-label="제품 설계 보드 축소"><Minimize2 size={15} /></button>
          <button type="button" onClick={(event) => { event.stopPropagation(); onZoomIn(); }} aria-label="제품 설계 보드 확대"><Maximize2 size={15} /></button>
          <button type="button" onClick={(event) => { event.stopPropagation(); onToggleWishlist(); }} aria-label={isWishlisted ? "찜 해제" : "찜하기"}><Heart size={15} fill={isWishlisted ? "currentColor" : "none"} /></button>
          <button type="button" onClick={(event) => { event.stopPropagation(); onResetPanel(); }} aria-label="제품 설계 보드 위치와 크기 초기화"><RotateCcw size={15} /></button>
          <button type="button" onClick={(event) => { event.stopPropagation(); onClosePanel(); }} aria-label="제품 정보 닫기"><X size={17} /></button>
        </div>
      </div>

      <div className="panel-content-interactive" onPointerDown={(event) => event.stopPropagation()} onDragStart={(event) => event.preventDefault()}>
        <div className="panel-context">
          <span>{summaryRoomLabels[focusedProduct.room]} · 제품 #{String(products.findIndex((product) => product.id === focusedProduct.id) + 1).padStart(2, "0")}</span>
          <b className={isFocusedSelected ? "is-selected" : ""}>{isFocusedSelected ? "플랜에 담김" : "검토 중"}</b>
        </div>
        <div className="product-summary">
          <div className="mini-product-icon"><House size={18} /></div>
          <div>
            <p>{focusedProduct.category}</p>
            <h2>{focusedProduct.name}</h2>
            <span>{focusedProduct.model}</span>
          </div>
        </div>
        <div className="panel-snapshot">
          <span>핵심 사양</span>
          <b>{focusedProduct.specs[0]}</b>
          <b>{focusedProduct.specs[1]}</b>
          {focusedProduct.description && <p className="product-detail-description">{focusedProduct.description}</p>}
          <span>예상 월 렌탈료 <strong>{formatRentalPrice(focusedProduct, term)}</strong></span>
        </div>
        {(focusedProduct.manufacturerModelNumber || formatPower(focusedProduct) || focusedProduct.installationConditions) && (
          <div className="product-detail-specs">
            <span>제품 상세 스펙</span>
            {focusedProduct.manufacturerModelNumber && <p><small>제조사 모델번호</small><b>{focusedProduct.manufacturerModelNumber}</b></p>}
            {formatPower(focusedProduct) && <p><small>소비전력</small><b>{formatPower(focusedProduct)}</b></p>}
            {focusedProduct.installationConditions && <p><small>설치 조건</small><b>{focusedProduct.installationConditions}</b></p>}
          </div>
        )}
        {sortedComparableProducts.length > 1 && (
          <section className="model-compare">
            <div className="model-compare-heading"><span>같은 카테고리 모델 비교</span><small>{sortedComparableProducts.length}개 모델 · {budget} 기준</small></div>
            <div className="model-compare-filter" role="group" aria-label="추천 모델 필터">
              <button type="button" className={badgeFilter === "all" ? "is-active" : ""} onClick={() => onBadgeFilterChange("all")}>전체</button>
              <button type="button" className={badgeFilter === "추천" ? "is-active" : ""} onClick={() => onBadgeFilterChange("추천")}>추천만</button>
              <button type="button" className={badgeFilter === "베스트" ? "is-active" : ""} onClick={() => onBadgeFilterChange("베스트")}>베스트만</button>
            </div>
            <div className="model-compare-sort" role="group" aria-label="모델 비교 정렬">
              <button type="button" className={compareSort === "default" ? "is-active" : ""} onClick={() => onCompareSortChange("default")}>기본</button>
              <button type="button" className={compareSort === "price-asc" ? "is-active" : ""} onClick={() => onCompareSortChange("price-asc")}>요금 ↑</button>
              <button type="button" className={compareSort === "price-desc" ? "is-active" : ""} onClick={() => onCompareSortChange("price-desc")}>요금 ↓</button>
              <button type="button" className={compareSort === "power-asc" ? "is-active" : ""} onClick={() => onCompareSortChange("power-asc")}>전력 ↑</button>
              <button type="button" className={compareSort === "power-desc" ? "is-active" : ""} onClick={() => onCompareSortChange("power-desc")}>전력 ↓</button>
            </div>
            <div className="model-compare-grid">
              {sortedComparableProducts.map((product) => {
                const isExpanded = expandedCompareId === product.id;
                return (
                  <div key={product.id} className={`model-compare-card ${product.id === focusedProduct.id ? "is-current" : ""} ${isExpanded ? "is-expanded" : ""}`}>
                    <button type="button" className="model-compare-card-header" onClick={() => setExpandedCompareId((current) => (current === product.id ? null : product.id))} aria-expanded={isExpanded}>
                      <span className="model-compare-image-wrap">
                        <img src={product.image} alt="" loading="lazy" />
                        {product.badge && <b className={`model-badge badge-${product.badge === "베스트" ? "best" : "recommended"}`}>{product.badge}</b>}
                      </span>
                      <span>
                        <small>{product.model}</small>
                        <strong>{product.name}</strong>
                        <em>{formatRentalPrice(product, term)}</em>
                      </span>
                      <ChevronDown size={14} className="model-compare-chevron" />
                    </button>
                    {isExpanded && (
                      <div className="model-compare-card-expanded">
                        {formatPower(product) && <p><small>소비전력</small><b>{formatPower(product)}</b></p>}
                        <p><small>모델번호</small><b>{product.manufacturerModelNumber ?? "미등록"}</b></p>
                        <p><small>설치 조건</small><b>{product.installationConditions ?? "상담 시 확인"}</b></p>
                        {product.description && <p className="model-compare-description">{product.description}</p>}
                        <button type="button" className="model-compare-switch" onClick={() => onSelectCompareProduct(product.id)}>
                          {product.id === focusedProduct.id ? "현재 보는 중인 제품" : "이 모델로 자세히 보기"} <ArrowUpRight size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
        {focusedProduct.room === "bathroom" && (
          <div className="bathroom-install-note">
            <span>
              <b>{focusedProduct.id === "bidet" ? "변기 일체형 위생 케어" : "세면·샤워 동선의 설치 제안"}</b>
              <small>{focusedProduct.id === "bidet" ? "현재 변기 위치에서 비데 케어를 검토하세요." : "현장 상담에서 배관·배수 환경을 확인해 주세요."}</small>
            </span>
          </div>
        )}
        <section className="option-section">
          <div className="option-heading"><span>01</span><h3>이용 기간</h3><small>약정 기준</small></div>
          <div className="option-grid">{terms.map((item) => <button key={item} className={term === item ? "active" : ""} onClick={() => onTermChange(item)}>{term === item && <Check size={13} />}{item}</button>)}</div>
        </section>
        <section className="option-section">
          <div className="option-heading"><span>02</span><h3>월 희망 가격대</h3><small>최대</small></div>
          <div className="option-grid">{budgets.map((item) => <button key={item} className={budget === item ? "active" : ""} onClick={() => onBudgetChange(item)}>{budget === item && <Check size={13} />}{item}</button>)}</div>
        </section>
        <button className={`selection-toggle ${isFocusedSelected ? "active" : ""}`} onClick={() => onToggleProduct(focusedProduct)}>
          {isFocusedSelected ? <><Check size={16} /> 플랜에서 선택 완료</> : <><Plus size={16} /> 플랜에 추가하기</>}
        </button>
      </div>

      <div className="panel-resize-handle" onPointerDown={onBeginPanelResize} onPointerMove={onUpdatePanelDrag} onPointerUp={onEndPanelDrag} onPointerCancel={onEndPanelDrag} role="slider" aria-label="제품 설계 보드 크기 조절" aria-valuemin={260} aria-valuemax={560} />
    </aside>
  );
}

