import { useState, useMemo } from "react";
import { Plus, Search, Edit2, Trash2, Eye, EyeOff, Sparkles, Filter, Droplets, Wind, Bath, BedDouble, Armchair } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SCENE_OPTIONS } from "./AdminProductFormTypes";
import type { DbCatalogProduct } from "../../../../server/db/catalogTypes";

interface Props {
  products: DbCatalogProduct[];
  selectedProductId: string | null;
  onSelectProduct: (product: DbCatalogProduct) => void;
  onAddNew: () => void;
  onDeleteProduct: (productId: string, name: string) => void;
  isDeleting: boolean;
}

const CATEGORY_ICONS: Record<string, any> = {
  "water-purifier": Droplets, "정수기": Droplets,
  "air-purifier": Wind, "공기청정기": Wind,
  "bidet": Bath, "비데": Bath,
  "mattress": BedDouble, "매트리스": BedDouble,
  "massage-chair": Armchair, "안마의자": Armchair,
};

export function AdminProductList({
  products,
  selectedProductId,
  onSelectProduct,
  onAddNew,
  onDeleteProduct,
  isDeleting,
}: Props) {
  const [search, setSearch] = useState("");
  const [sceneFilter, setSceneFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | "visible" | "hidden">("all");

  const categories = useMemo(() => {
    return Array.from(new Set(products.map((p) => p.category).filter(Boolean)));
  }, [products]);

  const sceneMap = useMemo(() => {
    return new Map<string, string>(SCENE_OPTIONS.map((s) => [s.id, s.label.split(" ")[0]]));
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: products.length };
    for (const p of products) {
      if (p.category) counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [products]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        !search.trim() ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.model.toLowerCase().includes(search.toLowerCase()) ||
        p.id.toLowerCase().includes(search.toLowerCase()) ||
        p.category.toLowerCase().includes(search.toLowerCase());

      const matchScene = sceneFilter === "all" || p.sceneId === sceneFilter;
      const matchCat = categoryFilter === "all" || p.category === categoryFilter;
      const matchVis =
        visibilityFilter === "all" ||
        (visibilityFilter === "visible" && p.visible) ||
        (visibilityFilter === "hidden" && !p.visible);

      return matchSearch && matchScene && matchCat && matchVis;
    });
  }, [products, search, sceneFilter, categoryFilter, visibilityFilter]);

  return (
    <section className="admin-product-list-card">
      <div className="product-category-tabs">
        <button
          type="button"
          className={`product-category-tab ${categoryFilter === "all" ? "is-active" : ""}`}
          onClick={() => setCategoryFilter("all")}
        >
          <Sparkles size={14} />
          <span>전체 품목</span>
          <span className="tab-count">{categoryCounts["all"] ?? 0}</span>
        </button>
        {categories.map((cat) => {
          const Icon = CATEGORY_ICONS[cat] || Filter;
          return (
            <button
              key={cat}
              type="button"
              className={`product-category-tab ${categoryFilter === cat ? "is-active" : ""}`}
              onClick={() => setCategoryFilter(cat)}
            >
              <Icon size={14} />
              <span>{cat}</span>
              <span className="tab-count">{categoryCounts[cat] ?? 0}</span>
            </button>
          );
        })}
      </div>

      <div className="product-list-toolbar">
        <div className="product-list-search">
          <Search size={15} />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="제품명, 모델명, 카테고리 실시간 검색..."
            aria-label="제품 검색"
          />
        </div>
        <div className="product-list-filters">
          <select value={sceneFilter} onChange={(e) => setSceneFilter(e.target.value)} aria-label="장면 필터">
            <option value="all">전체 장면</option>
            {SCENE_OPTIONS.map((sc) => (
              <option key={sc.id} value={sc.id}>{sc.label}</option>
            ))}
          </select>
          <select
            value={visibilityFilter}
            onChange={(e) => setVisibilityFilter(e.target.value as "all" | "visible" | "hidden")}
            aria-label="공개 상태 필터"
          >
            <option value="all">전체 상태</option>
            <option value="visible">공개만</option>
            <option value="hidden">숨김만</option>
          </select>
          <Button onClick={onAddNew} size="sm" className="add-product-btn">
            <Plus size={15} /> 새 제품 추가
          </Button>
        </div>
      </div>

      <div className="product-list-count">
        <span>선택된 카테고리 <strong>{filtered.length}</strong>개 제품 (전체 {products.length}개)</span>
      </div>

      <div className="product-table-wrapper">
        <table className="admin-product-table">
          <thead>
            <tr>
              <th>이미지</th>
              <th>제품 정보</th>
              <th>장면 / 카테고리</th>
              <th>월 렌탈료</th>
              <th>상태</th>
              <th>관리</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((product) => {
              const isSelected = selectedProductId === product.id;
              return (
                <tr key={product.id} className={isSelected ? "is-selected-row" : ""}>
                  <td className="product-img-col">
                    <img src={product.imageUrl || "/images/placeholder.webp"} alt={product.name} className="product-thumb" />
                  </td>
                  <td>
                    <div className="product-title-row">
                      <strong className="product-name">{product.name}</strong>
                      <span className="product-id-tag">{product.id}</span>
                    </div>
                    <div className="product-sub-info">
                      <span>{product.model}</span>
                      {product.badges?.length ? (
                        <span className="badge-pill">{product.badges.join(", ")}</span>
                      ) : null}
                    </div>
                  </td>
                  <td>
                    <span className="scene-tag">{sceneMap.get(product.sceneId) || product.sceneId}</span>
                    <span className="category-tag">{product.category}</span>
                  </td>
                  <td>
                    <div className="price-tag">
                      <span className="price-num">{product.rentalPrice5Yr?.toLocaleString() || product.rentalPrice?.toLocaleString() || "-"}</span>
                      <span className="price-unit">원/월</span>
                    </div>
                  </td>
                  <td>
                    <span className={`status-pill ${product.visible ? "is-visible" : "is-hidden"}`}>
                      {product.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                      {product.visible ? "공개" : "숨김"}
                    </span>
                  </td>
                  <td>
                    <div className="table-actions">
                      <Button size="sm" variant="outline" onClick={() => onSelectProduct(product)}>
                        <Edit2 size={13} /> 수정
                      </Button>
                      <Button size="sm" variant="destructive" disabled={isDeleting} onClick={() => onDeleteProduct(product.id, product.name)}>
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {!filtered.length && (
              <tr>
                <td colSpan={6} className="empty-table-cell">해당 카테고리에 조건과 일치하는 제품이 없습니다.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
