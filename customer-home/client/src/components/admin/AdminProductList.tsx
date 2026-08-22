import { useState, useMemo } from "react";
import { Plus, Search, Edit2, Trash2, Eye, EyeOff, Sparkles, Filter } from "lucide-react";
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
      <div className="product-list-toolbar">
        <div className="product-list-search">
          <Search size={15} />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="제품명, 모델명, ID, 카테고리 검색..."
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
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="카테고리 필터">
            <option value="all">전체 카테고리</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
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
        <span>총 <strong>{filtered.length}</strong>개 제품 ({products.length}개 중)</span>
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
              <th>정렬순서</th>
              <th>관리</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((product) => {
              const isSelected = selectedProductId === product.id;
              return (
                <tr key={product.id} className={isSelected ? "is-selected-row" : ""}>
                  <td className="product-img-col">
                    <div className="product-mini-thumb">
                      {product.image ? (
                        <img src={product.image} alt={product.name} />
                      ) : (
                        <div className="product-no-img">No Img</div>
                      )}
                    </div>
                  </td>
                  <td className="product-info-col">
                    <div className="product-name-row">
                      <strong>{product.name}</strong>
                      {product.badge && <span className="product-badge-chip">{product.badge}</span>}
                    </div>
                    <small className="product-id-text">ID: {product.id} · {product.model}</small>
                    {product.specs?.[0] && <div className="product-spec-chip">{product.specs[0]}</div>}
                  </td>
                  <td>
                    <span className="scene-chip">{sceneMap.get(product.sceneId) ?? product.sceneId}</span>
                    <span className="category-chip">{product.category}</span>
                  </td>
                  <td className="product-fee-col">
                    <strong>{Number(product.monthlyFee).toLocaleString("ko-KR")}원</strong>
                    <small>/월</small>
                  </td>
                  <td>
                    {product.visible ? (
                      <span className="status-chip is-visible"><Eye size={12} /> 공개</span>
                    ) : (
                      <span className="status-chip is-hidden"><EyeOff size={12} /> 숨김</span>
                    )}
                  </td>
                  <td className="sort-order-col">{product.sortOrder ?? 0}</td>
                  <td className="actions-col">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onSelectProduct(product)}
                      className="edit-btn"
                    >
                      <Edit2 size={13} /> 수정
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onDeleteProduct(product.id, product.name)}
                      disabled={isDeleting}
                      className="delete-btn"
                    >
                      <Trash2 size={13} />
                    </Button>
                  </td>
                </tr>
              );
            })}
            {!filtered.length && (
              <tr>
                <td colSpan={7} className="product-table-empty">
                  조건에 맞는 제품이 없습니다.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
