import { useState, useRef } from "react";
import { Plus, RefreshCw, ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import AdminShell from "./AdminShell";
import { AdminProtected } from "./AdminAuth";
import { AdminProductList } from "@/components/admin/AdminProductList";
import { AdminProductForm } from "@/components/admin/AdminProductForm";
import { ProductReorderModal } from "@/components/admin/ProductReorderModal";
import type { DbCatalogProduct } from "../../../server/db/catalogTypes";
import "./AdminProductCatalog.css";

export function CatalogContent() {
  const [selectedProduct, setSelectedProduct] = useState<DbCatalogProduct | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showReorder, setShowReorder] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  const utils = trpc.useUtils();
  const productsQuery = trpc.products.adminList.useQuery(undefined, { retry: false });

  const deleteMutation = trpc.products.delete.useMutation({
    onSuccess: () => {
      toast.success("제품이 삭제되었습니다.");
      utils.products.adminList.invalidate();
      if (selectedProduct) {
        setSelectedProduct(null);
        setShowForm(false);
      }
    },
    onError: (err) => {
      toast.error(err.message || "제품 삭제에 실패했습니다.");
    },
  });

  const handleSelectProduct = (product: DbCatalogProduct) => {
    setSelectedProduct(product);
    setShowForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  const handleAddNew = () => {
    setSelectedProduct(null);
    setShowForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  const handleDeleteProduct = (productId: string, productName: string) => {
    if (window.confirm(`정말 "${productName}" (ID: ${productId}) 제품을 삭제하시겠습니까?`)) {
      deleteMutation.mutate({ id: productId });
    }
  };

  const products = productsQuery.data ?? [];

  return (
    <AdminShell eyebrow="CATALOG" title="제품 마스터 관리">
      <div className="admin-catalog-page">
        <header className="admin-catalog-hero">
          <div>
            <span className="admin-section-label">CATALOG & PRICING MASTER</span>
            <h1>제품 마스터 관리</h1>
            <p>
              고객 홈투어 쇼룸에 노출되는 전체 제품 카탈로그, 렌탈 요금제, 마커 좌표 및 스펙 데이터를
              중앙에서 등록하고 수정합니다.
            </p>
          </div>
          <div className="admin-catalog-hero-actions">
            <Button variant="outline" size="sm" onClick={() => setShowReorder(true)}>
              <ArrowUpDown size={14} className="mr-1" /> 순서 변경
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => productsQuery.refetch()}
              disabled={productsQuery.isFetching}
            >
              <RefreshCw size={14} className={productsQuery.isFetching ? "animate-spin" : ""} /> 새로고침
            </Button>
            <Button size="sm" onClick={handleAddNew}>
              <Plus size={15} /> 새 제품 등록
            </Button>
          </div>
        </header>

        {showForm && (
          <div ref={formRef} className="admin-catalog-form-container">
            <AdminProductForm
              initialProduct={selectedProduct}
              onSuccess={() => { setShowForm(false); setSelectedProduct(null); }}
              onCancel={() => { setShowForm(false); setSelectedProduct(null); }}
            />
          </div>
        )}

        <AdminProductList
          products={products}
          selectedProductId={selectedProduct?.id ?? null}
          onSelectProduct={handleSelectProduct}
          onAddNew={handleAddNew}
          onDeleteProduct={handleDeleteProduct}
          isDeleting={deleteMutation.isPending}
        />

        <ProductReorderModal
          open={showReorder}
          onClose={() => setShowReorder(false)}
          products={products.map((p) => ({ id: p.id, name: p.name, category: p.category, sortOrder: p.sortOrder }))}
        />
      </div>
    </AdminShell>
  );
}

export default function AdminCatalog() {
  return (
    <AdminProtected>
      <CatalogContent />
    </AdminProtected>
  );
}
