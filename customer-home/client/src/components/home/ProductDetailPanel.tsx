import React, { useState, type CSSProperties } from "react";
import { ArrowUpRight, Check, ChevronDown, GripVertical, Heart, House, Maximize2, Minimize2, Plus, RotateCcw, Sparkles, X } from "lucide-react";
import { Product, getRentalFee, formatRentalPrice, terms, budgets, summaryRoomLabels } from "./types";
import { useI18n } from "@/lib/i18n/useI18n";
import { BADGE_KEY, CATEGORY_KEY } from "@/lib/i18n/categoryMapping";
import { resolveProductText } from "@/lib/i18n/resolveProductText";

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

  const { t, lang } = useI18n();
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

  const focusedCategoryLabel = t(`product.category.${CATEGORY_KEY[focusedProduct.category] ?? focusedProduct.category}`, { defaultValue: focusedProduct.category });
  const focusedNameLabel = resolveProductText(focusedProduct, lang, "name");
  const focusedSpec1 = resolveProductText(focusedProduct, lang, "spec1");
  const focusedSpec2 = resolveProductText(focusedProduct, lang, "spec2");
  const roomLabel = summaryRoomLabels[focusedProduct.room] ?? focusedProduct.room;

  return (
    <aside
      className={`rental-panel panel-interactive is-open ${
        Number.parseFloat(focusedProduct.position.left) >= 60 ? "panel-left" : ""
      } ${isPanelDragging ? "is-dragging" : ""}`}
      style={panelStyle}
      aria-label={t("a11y.productPanel.detailInfo")}
    >
      <div
        className="panel-head"
        role="group"
        aria-label={t("a11y.productPanel.dragHeader")}
        onPointerDown={onBeginPanelDrag}
        onPointerMove={onUpdatePanelDrag}
        onPointerUp={onEndPanelDrag}
        onPointerCancel={onEndPanelDrag}
        onLostPointerCapture={onEndPanelDrag}
      >
        <div className="panel-drag-handle">
          <span className="panel-kicker"><Sparkles size={14} /> {t("productDetail.boardTitle")} <GripVertical size={13} className="panel-grip-icon" /></span>
        </div>
        <div className="panel-head-actions" onPointerDown={(event) => { event.stopPropagation(); onEndPanelDrag(); }}>
          <button type="button" onClick={(event) => { event.stopPropagation(); onZoomOut(); }} aria-label={t("a11y.productPanel.zoomOut")}><Minimize2 size={15} /></button>
          <button type="button" onClick={(event) => { event.stopPropagation(); onZoomIn(); }} aria-label={t("a11y.productPanel.zoomIn")}><Maximize2 size={15} /></button>
          <button type="button" onClick={(event) => { event.stopPropagation(); onToggleWishlist(); }} aria-label={isWishlisted ? t("a11y.wishlist.remove") : t("a11y.wishlist.add")}><Heart size={15} fill={isWishlisted ? "currentColor" : "none"} /></button>
          <button type="button" onClick={(event) => { event.stopPropagation(); onResetPanel(); }} aria-label={t("a11y.productPanel.resetPanel")}><RotateCcw size={15} /></button>
          <button type="button" onClick={(event) => { event.stopPropagation(); onClosePanel(); }} aria-label={t("a11y.productPanel.closePanel")}><X size={17} /></button>
        </div>
      </div>

      <div className="panel-content-interactive" onPointerDown={(event) => event.stopPropagation()} onDragStart={(event) => event.preventDefault()}>
        <div className="panel-context">
          <span>{t("productDetail.roomContext", { room: roomLabel, index: String(products.findIndex((product) => product.id === focusedProduct.id) + 1).padStart(2, "0") })}</span>
          <b className={isFocusedSelected ? "is-selected" : ""}>{isFocusedSelected ? t("productDetail.inPlan") : t("productDetail.reviewing")}</b>
        </div>
        <div className="product-summary">
          <div className="mini-product-icon"><House size={18} /></div>
          <div>
            <p>{focusedCategoryLabel}</p>
            <h2>{focusedNameLabel}</h2>
            <span>{focusedProduct.model}</span>
          </div>
        </div>
        <div className="panel-snapshot">
          <span>{t("productDetail.coreSpecs")}</span>
          <b>{focusedSpec1}</b>
          <b>{focusedSpec2}</b>
          {focusedProduct.description && <p className="product-detail-description">{focusedProduct.description}</p>}
          <span>{t("productDetail.estMonthlyFee")} <strong>{formatRentalPrice(focusedProduct, term, t)}</strong></span>
        </div>
        {(focusedProduct.manufacturerModelNumber || formatPower(focusedProduct) || focusedProduct.installationConditions) && (
          <div className="product-detail-specs">
            <span>{t("productDetail.detailedSpecs")}</span>
            {focusedProduct.manufacturerModelNumber && <p><small>{t("productDetail.manufacturerModelNumber")}</small><b>{focusedProduct.manufacturerModelNumber}</b></p>}
            {formatPower(focusedProduct) && <p><small>{t("productDetail.powerConsumption")}</small><b>{formatPower(focusedProduct)}</b></p>}
            {focusedProduct.installationConditions && <p><small>{t("productDetail.installationConditions")}</small><b>{focusedProduct.installationConditions}</b></p>}
          </div>
        )}
        {sortedComparableProducts.length > 1 && (
          <section className="model-compare">
            <div className="model-compare-heading"><span>{t("productDetail.sameCategoryCompare")}</span><small>{t("productDetail.sameCategoryCountBudget", { count: sortedComparableProducts.length, budget })}</small></div>
            <div className="model-compare-filter" role="group" aria-label={t("a11y.productPanel.filterGroup")}>
              <button type="button" className={badgeFilter === "all" ? "is-active" : ""} onClick={() => onBadgeFilterChange("all")}>{t("productDetail.filterAll")}</button>
              <button type="button" className={badgeFilter === "추천" ? "is-active" : ""} onClick={() => onBadgeFilterChange("추천")}>{t("productDetail.filterRecommendedOnly")}</button>
              <button type="button" className={badgeFilter === "베스트" ? "is-active" : ""} onClick={() => onBadgeFilterChange("베스트")}>{t("productDetail.filterBestOnly")}</button>
            </div>
            <div className="model-compare-sort" role="group" aria-label={t("a11y.productPanel.sortGroup")}>
              <button type="button" className={compareSort === "default" ? "is-active" : ""} onClick={() => onCompareSortChange("default")}>{t("productDetail.sortDefault")}</button>
              <button type="button" className={compareSort === "price-asc" ? "is-active" : ""} onClick={() => onCompareSortChange("price-asc")}>{t("productDetail.sortPriceAsc")}</button>
              <button type="button" className={compareSort === "price-desc" ? "is-active" : ""} onClick={() => onCompareSortChange("price-desc")}>{t("productDetail.sortPriceDesc")}</button>
              <button type="button" className={compareSort === "power-asc" ? "is-active" : ""} onClick={() => onCompareSortChange("power-asc")}>{t("productDetail.sortPowerAsc")}</button>
              <button type="button" className={compareSort === "power-desc" ? "is-active" : ""} onClick={() => onCompareSortChange("power-desc")}>{t("productDetail.sortPowerDesc")}</button>
            </div>
            <div className="model-compare-grid">
              {sortedComparableProducts.map((product) => {
                const isExpanded = expandedCompareId === product.id;
                const compareProductName = resolveProductText(product, lang, "name");
                const compareBadgeLabel = product.badge ? t(`product.badge.${BADGE_KEY[product.badge] ?? product.badge}`, { defaultValue: product.badge }) : "";
                return (
                  <div key={product.id} className={`model-compare-card ${product.id === focusedProduct.id ? "is-current" : ""} ${isExpanded ? "is-expanded" : ""}`}>
                    <button type="button" className="model-compare-card-header" onClick={() => setExpandedCompareId((current) => (current === product.id ? null : product.id))} aria-expanded={isExpanded}>
                      <span className="model-compare-image-wrap">
                        <img src={product.image} alt="" loading="lazy" />
                        {product.badge && <b className={`model-badge badge-${product.badge === "베스트" ? "best" : "recommended"}`}>{compareBadgeLabel}</b>}
                      </span>
                      <span>
                        <small>{product.model}</small>
                        <strong>{compareProductName}</strong>
                        <em>{formatRentalPrice(product, term, t)}</em>
                      </span>
                      <ChevronDown size={14} className="model-compare-chevron" />
                    </button>
                    {isExpanded && (
                      <div className="model-compare-card-expanded">
                        {formatPower(product) && <p><small>{t("productDetail.powerConsumption")}</small><b>{formatPower(product)}</b></p>}
                        <p><small>{t("productDetail.manufacturerModelNumber")}</small><b>{product.manufacturerModelNumber ?? t("productDetail.unregistered")}</b></p>
                        <p><small>{t("productDetail.installationConditions")}</small><b>{product.installationConditions ?? t("productDetail.consultationCheck")}</b></p>
                        {product.description && <p className="model-compare-description">{product.description}</p>}
                        <button type="button" className="model-compare-switch" onClick={() => onSelectCompareProduct(product.id)}>
                          {product.id === focusedProduct.id ? t("productDetail.currentlyViewing") : t("productDetail.viewInDetail")} <ArrowUpRight size={13} />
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
              <b>{focusedProduct.id === "bidet" ? t("productDetail.bidetSanitationNote") : t("productDetail.waterLineProposalNote")}</b>
              <small>{focusedProduct.id === "bidet" ? t("productDetail.bidetSanitationDesc") : t("productDetail.waterLineProposalDesc")}</small>
            </span>
          </div>
        )}
        <section className="option-section">
          <div className="option-heading"><span>01</span><h3>{t("productDetail.contractTerm")}</h3><small>{t("productDetail.contractBasis")}</small></div>
          <div className="option-grid">{terms.map((item) => <button key={item} className={term === item ? "active" : ""} onClick={() => onTermChange(item)}>{term === item && <Check size={13} />}{t(`showroom.cart.term.${item}`)}</button>)}</div>
        </section>
        <section className="option-section">
          <div className="option-heading"><span>02</span><h3>{t("productDetail.desiredMonthlyBudget")}</h3><small>{t("productDetail.max")}</small></div>
          <div className="option-grid">{budgets.map((item) => <button key={item} className={budget === item ? "active" : ""} onClick={() => onBudgetChange(item)}>{budget === item && <Check size={13} />}{t(`productDetail.budget.${item}`)}</button>)}</div>
        </section>
        <button className={`selection-toggle ${isFocusedSelected ? "active" : ""}`} onClick={() => onToggleProduct(focusedProduct)}>
          {isFocusedSelected ? <><Check size={16} /> {t("productDetail.selectedInPlan")}</> : <><Plus size={16} /> {t("productDetail.addPlan")}</>}
        </button>
      </div>

      <div className="panel-resize-handle" onPointerDown={onBeginPanelResize} onPointerMove={onUpdatePanelDrag} onPointerUp={onEndPanelDrag} onPointerCancel={onEndPanelDrag} role="slider" aria-label={t("a11y.productPanel.resizeSlider")} aria-valuemin={260} aria-valuemax={560} />
    </aside>
  );
}

