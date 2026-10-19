import { useState, useMemo, useEffect } from "react";
import { Plus, Search, Edit2, Trash2, Eye, EyeOff, Layers, Filter, Droplets, Droplet, Wind, Bath, BedDouble, BedSingle, Bed, Armchair, CreditCard, Shirt, Recycle, CookingPot, CloudRain, Snowflake, Waves } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SCENE_OPTIONS } from "./AdminProductFormTypes";
import type { DbCatalogProduct } from "../../../../server/db/catalogTypes";
import { AdminProductListPager } from "./AdminProductListPager";
import { AdminPlaceholderLinkBadge } from "./AdminPlaceholderLinkBadge";
import { categoryLabel } from "@/lib/adminCategoryLabels";
import { trpc } from "@/lib/trpc";
import { CARD_PRICE_LABEL, minEntryCardDiscount } from "@/lib/cardDiscount";

const PAGE_SIZE = 20;

interface Props {
  products: DbCatalogProduct[];
  selectedProductId: string | null;
  onSelectProduct: (product: DbCatalogProduct) => void;
  onAddNew: () => void;
  onDeleteProduct?: (productId: string, name: string) => void;
  isDeleting: boolean;
}

const CATEGORY_ICONS: Record<string, any> = {
  "water-purifier": Droplets, purifier: Droplets, "정수기": Droplets, "air-purifier": Wind, air: Wind, "공기청정기": Wind, bidet: Bath, "비데": Bath, mattress: BedDouble, "매트리스": BedDouble, "massage-chair": Armchair, massage: Armchair, "안마의자": Armchair, softener: Droplet, "연수기": Droplet, onebody: BedDouble, "원바디 매트리스": BedDouble, style: Shirt, "의류청정기": Shirt, "food-waste": Recycle, "음식물처리기": Recycle, induction: CookingPot, "인덕션": CookingPot, humidifier: Waves, "가습기": Waves, dehumidifier: CloudRain, "제습기": CloudRain, aircon: Snowflake, "에어컨": Snowflake, "bed-frame": BedSingle, "침대프레임": BedSingle, "massage-bed": Bed, "안마베드": Bed,
};

export function AdminProductList({ products, selectedProductId, onSelectProduct, onAddNew, onDeleteProduct, isDeleting }: Props) {
  const { data: rules } = trpc.pricingRules.get.useQuery();
  const cardDiscount = minEntryCardDiscount(rules?.cards);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [sceneFilter, setSceneFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | "visible" | "hidden">("all");
  const [missingDimensionsOnly, setMissingDimensionsOnly] = useState(false);
  const [brokenImageIds, setBrokenImageIds] = useState<Set<string>>(new Set());

  const categories = useMemo(() => Array.from(new Set(products.map((p) => p.category).filter(Boolean))), [products]);
  const sceneMap = useMemo(() => new Map<string, string>(SCENE_OPTIONS.map((s) => [s.id, s.label.split(" ")[0]])), []);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: products.length };
    for (const p of products) {
      if (p.category) counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchSearch = !q || [p.name, p.model, p.id, p.category].some((f) => f?.toLowerCase().includes(q));
      const matchScene = sceneFilter === "all" || p.sceneId === sceneFilter;
      const matchCat = categoryFilter === "all" || p.category === categoryFilter;
      const matchVis = visibilityFilter === "all" || (visibilityFilter === "visible" ? p.visible : !p.visible);
      const hasDims = Boolean((p as any).dimensions?.widthMm && (p as any).dimensions?.heightMm && (p as any).dimensions?.depthMm);
      return matchSearch && matchScene && matchCat && matchVis && (!missingDimensionsOnly || !hasDims);
    });
  }, [products, search, sceneFilter, categoryFilter, visibilityFilter, missingDimensionsOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, sceneFilter, categoryFilter, visibilityFilter, missingDimensionsOnly]);

  return (
    <section className="admin-product-list-card">
      {brokenImageIds.size > 0 && (
        <div style={{ padding: "6px 12px", background: "rgba(239,68,68,0.15)", color: "var(--admin-danger-text)", borderRadius: "6px", fontSize: "12px", fontWeight: 600, marginBottom: "8px" }}>
          ⚠️ 이미지 깨짐 {brokenImageIds.size}건 발견: 제품 수정에서 유효한 이미지 URL로 교체해주세요.
        </div>
      )}
      <div className="product-category-tabs">
        <button type="button" className={`product-category-tab ${categoryFilter === "all" ? "is-active" : ""}`} onClick={() => setCategoryFilter("all")}>
          <Layers size={14} />
          <span>전체 ({categoryCounts["all"] ?? 0})</span>
        </button>
        {categories.map((cat) => {
          const Icon = CATEGORY_ICONS[cat] || Filter;
          return (
            <button key={cat} type="button" className={`product-category-tab ${categoryFilter === cat ? "is-active" : ""}`} onClick={() => setCategoryFilter(cat)}>
              <Icon size={14} />
              <span>{categoryLabel(cat)} ({categoryCounts[cat] ?? 0})</span>
            </button>
          );
        })}
      </div>

      <div className="product-list-toolbar">
        <div className="search-box">
          <Search size={14} />
          <Input placeholder="제품명, 모델명, ID 검색..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="filter-group">
          <select value={sceneFilter} onChange={(e) => setSceneFilter(e.target.value)} className="admin-filter-select">
            <option value="all">전체 공간</option>
            {SCENE_OPTIONS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          <select value={visibilityFilter} onChange={(e) => setVisibilityFilter(e.target.value as any)} className="admin-filter-select">
            <option value="all">전체 상태</option>
            <option value="visible">공개만</option>
            <option value="hidden">숨김만</option>
          </select>
          <label style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", cursor: "pointer" }}>
            <input type="checkbox" checked={missingDimensionsOnly} onChange={(e) => setMissingDimensionsOnly(e.target.checked)} />
            치수누락만
          </label>
          <Button size="sm" onClick={onAddNew}><Plus size={14} /> 제품 등록</Button>
        </div>
      </div>

      <div className="product-table-wrapper">
        <table className="admin-product-table">
          <thead>
            <tr>
              <th>이미지</th>
              <th>제품정보</th>
              <th>공간/분류</th>
              <th>월 렌탈료</th>
              <th>상태</th>
              <th>관리</th>
            </tr>
          </thead>
          <tbody>
            {paginated.map((product) => {
              const basePrice = product.monthlyFee || 0;
              const cardPrice = Math.max(0, basePrice - (cardDiscount ?? 0));
              const dims = (product as any).dimensions;
              const isBroken = brokenImageIds.has(product.id);
              return (
                <tr key={product.id} className={selectedProductId === product.id ? "is-selected-row" : ""}>
                  <td className="product-img-col">
                    <img
                      src={product.image || "/images/placeholder.webp"}
                      alt={product.name}
                      className="product-thumb"
                      onError={() => setBrokenImageIds((prev) => { const s = new Set(prev); s.add(product.id); return s; })}
                    />
                  </td>
                  <td>
                    <div className="product-title-row">
                      <strong className="product-name">{product.name}</strong>
                      <AdminPlaceholderLinkBadge productId={product.id} onSelectProduct={onSelectProduct} products={products} />
                      <span className="product-id-tag" data-user-content="true">{product.id}</span>
                      {isBroken && (
                        <span style={{ fontSize: "10px", padding: "1px 5px", borderRadius: "4px", background: "rgba(239,68,68,0.15)", color: "var(--admin-danger-text)", fontWeight: 700 }}>
                          imageBroken (이미지 깨짐)
                        </span>
                      )}
                      <span style={{ fontSize: "10px", padding: "1px 5px", borderRadius: "4px", background: dims?.widthMm ? "rgba(59,130,246,0.15)" : "var(--admin-warning-soft)", color: dims?.widthMm ? "#60a5fa" : "var(--admin-warning-text)" }}>
                        {dims?.widthMm ? `${dims.widthMm}×${dims.depthMm}×${dims.heightMm}` : "치수 없음"}
                      </span>
                    </div>
                    <div className="product-sub-info"><span>{product.model}</span></div>
                  </td>
                  <td>
                    <span className="scene-tag">{sceneMap.get(product.sceneId) || product.sceneId}</span>
                    <span className="category-tag">{categoryLabel(product.category)}</span>
                  </td>
                  <td>
                    <div className="price-tag">
                      <span className="price-num">{basePrice ? basePrice.toLocaleString() + "원" : "-"}</span>
                      {basePrice > 0 && cardDiscount !== null && (
                        <div style={{ fontSize: "11px", color: "var(--admin-success-text)", fontWeight: 600, display: "flex", alignItems: "center", gap: "2px", marginTop: "2px" }}>
                          <CreditCard size={11} /> {CARD_PRICE_LABEL(cardPrice.toLocaleString())}
                        </div>
                      )}
                    </div>
                  </td>
                  <td>
                    <span className={`status-pill ${product.visible ? "is-visible" : "is-hidden"}`}>
                      {product.visible ? <Eye size={12} /> : <EyeOff size={12} />} {product.visible ? "공개" : "숨김"}
                    </span>
                  </td>
                  <td>
                    <div className="table-actions">
                      <Button size="sm" variant="outline" onClick={() => onSelectProduct(product)}><Edit2 size={13} /> 수정</Button>
                      {onDeleteProduct && (<Button size="sm" variant="destructive" disabled={isDeleting} onClick={() => onDeleteProduct(product.id, product.name)}><Trash2 size={13} /></Button>)}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <AdminProductListPager currentPage={currentPage} totalPages={totalPages} onPrev={() => setPage((p) => Math.max(1, p - 1))} onNext={() => setPage((p) => Math.min(totalPages, p + 1))} />
      )}
    </section>
  );
}
