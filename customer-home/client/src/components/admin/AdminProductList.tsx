import { useState, useMemo, useEffect } from "react";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { DbCatalogProduct } from "../../../../server/db/catalogTypes";
import type { StoreCategoryNode } from "@shared/storeTypes";
import { AdminProductListPager } from "./AdminProductListPager";
import { AdminProductCategoryTabs } from "./AdminProductCategoryTabs";
import { AdminProductCardGrid } from "./AdminProductCardGrid";
import { buildTabs } from "@/lib/adminProductTabs";
import { categoryLabel } from "@/lib/adminCategoryLabels";
import { trpc } from "@/lib/trpc";

const PAGE_SIZE = 20;

interface Props {
  products: DbCatalogProduct[];
  categoryTree?: StoreCategoryNode[] | null;
  selectedProductId: string | null;
  onSelectProduct: (product: DbCatalogProduct) => void;
  onAddNew: () => void;
  onDeleteProduct?: (productId: string, name: string) => void;
  isDeleting: boolean;
}

export function AdminProductList({
  products,
  categoryTree,
  selectedProductId,
  onSelectProduct,
  onAddNew,
  onDeleteProduct,
  isDeleting,
}: Props) {
  const { data: rules } = trpc.pricingRules.get.useQuery();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [activeTabId, setActiveTabId] = useState("");
  const [activeSubTabId, setActiveSubTabId] = useState("");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | "visible" | "hidden">("all");
  const [missingDimensionsOnly, setMissingDimensionsOnly] = useState(false);
  const [brokenImageIds] = useState<Set<string>>(new Set());

  const tabs = useMemo(() => buildTabs(categoryTree, products), [categoryTree, products]);

  const currentTab = useMemo(() => {
    return tabs.find((t) => t.id === activeTabId) || tabs[0];
  }, [tabs, activeTabId]);

  const baseProducts = useMemo(() => {
    if (!currentTab) return [];
    if (activeSubTabId && currentTab.subTabs.length > 0) {
      const sub = currentTab.subTabs.find((s) => s.id === activeSubTabId);
      if (sub) return sub.products;
    }
    return currentTab.products;
  }, [currentTab, activeSubTabId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return baseProducts.filter((p) => {
      const matchSearch =
        !q ||
        [p.name, p.model, p.id, p.category, categoryLabel(p.category || "")].some((f) =>
          f?.toLowerCase().includes(q)
        );
      const matchVis =
        visibilityFilter === "all" || (visibilityFilter === "visible" ? p.visible : !p.visible);
      const hasDims = Boolean(
        (p as any).dimensions?.widthMm &&
          (p as any).dimensions?.heightMm &&
          (p as any).dimensions?.depthMm
      );
      return matchSearch && matchVis && (!missingDimensionsOnly || !hasDims);
    });
  }, [baseProducts, search, visibilityFilter, missingDimensionsOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, visibilityFilter, missingDimensionsOnly, activeTabId, activeSubTabId]);

  return (
    <section className="admin-product-list-card" data-user-content="true">
      {brokenImageIds.size > 0 && (
        <div
          style={{
            padding: "6px 12px",
            background: "rgba(239,68,68,0.15)",
            color: "var(--admin-danger-text)",
            borderRadius: "6px",
            fontSize: "12px",
            fontWeight: 600,
            marginBottom: "8px",
          }}
        >
          ⚠️ 이미지 깨짐 {brokenImageIds.size}건 발견: 제품 수정에서 유효한 이미지 URL로 교체해주세요.
        </div>
      )}

      {tabs.length > 0 && (
        <AdminProductCategoryTabs
          tabs={tabs}
          activeTabId={currentTab?.id ?? ""}
          onSelectTab={setActiveTabId}
          activeSubTabId={activeSubTabId}
          onSelectSubTab={setActiveSubTabId}
        />
      )}

      <div className="product-list-toolbar">
        <div className="search-box">
          <Search size={14} />
          <Input
            placeholder="제품명, 모델명, ID 검색..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="filter-group">
          <select
            value={visibilityFilter}
            onChange={(e) => setVisibilityFilter(e.target.value as any)}
            className="admin-filter-select"
          >
            <option value="all">전체 상태</option>
            <option value="visible">공개만</option>
            <option value="hidden">숨김만</option>
          </select>
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "4px",
              fontSize: "11px",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={missingDimensionsOnly}
              onChange={(e) => setMissingDimensionsOnly(e.target.checked)}
            />
            치수누락만
          </label>
          <Button size="sm" onClick={onAddNew}>
            <Plus size={14} /> 제품 등록
          </Button>
        </div>
      </div>

      <AdminProductCardGrid
        products={paginated}
        allProducts={products}
        selectedProductId={selectedProductId}
        onSelectProduct={onSelectProduct}
        onDeleteProduct={onDeleteProduct}
        isDeleting={isDeleting}
        brokenImageIds={brokenImageIds}
        rules={rules}
      />

      {totalPages > 1 && (
        <AdminProductListPager
          currentPage={currentPage}
          totalPages={totalPages}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
        />
      )}
    </section>
  );
}
