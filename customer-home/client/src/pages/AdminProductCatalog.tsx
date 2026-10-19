import { useState, useRef } from "react";
import { Package, Plus, RefreshCw, FileImage, Tags } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { ConfirmActionDialog } from "@/components/admin/ConfirmActionDialog";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";
import AdminShell from "./AdminShell";
import { AdminProtected } from "./AdminAuth";
import { AdminProductList } from "@/components/admin/AdminProductList";
import { AdminProductForm } from "@/components/admin/AdminProductForm";
import { AssetsGalleryContent } from "./AdminAssetsGallery";
import { TagManagerContent } from "./AdminTagManager";
import { AdminStorefrontLink } from "@/components/admin/AdminStorefrontLink";
import { STOREFRONT_LINK_TEXTS } from "@/lib/adminNavGroups";
import type { DbCatalogProduct } from "../../../server/db/catalogTypes";
import "./AdminProductCatalog.css";

function CatalogContent() {
  const [activeTab, setActiveTab] = useState<"products" | "assets" | "tags">("products");
  const [selectedProduct, setSelectedProduct] = useState<DbCatalogProduct | null>(null);
  const [showForm, setShowForm] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const meQuery = trpc.admin.me.useQuery(undefined, { retry: false });
  const canDelete = meQuery.data?.role === "president" || meQuery.data?.role === "super_admin";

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
    if (!canDelete) return;
    setDeleteTarget({ id: productId, name: productName });
  };

  const handleFormSuccess = () => {
    setShowForm(false);
    setSelectedProduct(null);
  };

  const handleFormCancel = () => {
    setShowForm(false);
    setSelectedProduct(null);
  };

  const products = productsQuery.data ?? [];

  return (
    <AdminShell eyebrow="CATALOG" title="제품 마스터 관리">
      <div className="admin-catalog-page">
        <div className="admin-catalog-tabs">
          <button
            type="button"
            className={`admin-catalog-tab-btn ${activeTab === "products" ? "is-active" : ""}`}
            onClick={() => setActiveTab("products")}
          >
            <Package size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "4px" }} />
            제품 목록
          </button>
          <button
            type="button"
            className={`admin-catalog-tab-btn ${activeTab === "assets" ? "is-active" : ""}`}
            onClick={() => setActiveTab("assets")}
          >
            <FileImage size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "4px" }} />
            이미지 자산
          </button>
          <button
            type="button"
            className={`admin-catalog-tab-btn ${activeTab === "tags" ? "is-active" : ""}`}
            onClick={() => setActiveTab("tags")}
          >
            <Tags size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "4px" }} />
            태그 사전
          </button>
        </div>

        {activeTab === "assets" && <AssetsGalleryContent withoutShell />}
        {activeTab === "tags" && <TagManagerContent withoutShell />}
        {activeTab === "products" && (
          <>
            <header className="admin-catalog-hero">
              <div>
                <h1>제품 마스터 관리</h1>
                <p>
                  고객 사이트(스토어)에 나오는 제품·가격·상세를 관리합니다
                </p>
              </div>
              <div className="admin-catalog-hero-actions">
                <AdminStorefrontLink href="/" label={STOREFRONT_LINK_TEXTS.catalogHomeLabel} className="mr-2" />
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
                  onSuccess={handleFormSuccess}
                  onCancel={handleFormCancel}
                  canR2={canDelete}
                />
              </div>
            )}

            {productsQuery.isLoading ? (
              <ExperienceState kind="loading" title="제품 목록 불러오는 중" description="등록된 제품 카탈로그를 불러오고 있습니다..." />
            ) : productsQuery.isError ? (
              <ExperienceState kind="error" title={ADMIN_STATE_TEXT.loadFailTitle} description={ADMIN_STATE_TEXT.loadFailDesc} actionLabel={ADMIN_STATE_TEXT.retry} onAction={() => productsQuery.refetch()} />
            ) : products.length === 0 ? (
              <ExperienceState kind="empty" title="등록된 제품이 없습니다" description="새 제품 등록 버튼을 눌러 첫 제품을 추가해 보세요." />
            ) : (
              <AdminProductList
                products={products}
                selectedProductId={selectedProduct?.id ?? null}
                onSelectProduct={handleSelectProduct}
                onAddNew={handleAddNew}
                onDeleteProduct={canDelete ? handleDeleteProduct : undefined}
                isDeleting={deleteMutation.isPending}
              />
            )}
          </>
        )}
      </div>
      {deleteTarget && (
        <ConfirmActionDialog
          open
          onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}
          {...CONFIRM_TEXT.productDelete(deleteTarget.name)}
          cancelLabel={CONFIRM_TEXT.cancel}
          danger
          pending={deleteMutation.isPending}
          onConfirm={() => { deleteMutation.mutate({ id: deleteTarget.id }); setDeleteTarget(null); }}
        />
      )}
    </AdminShell>
  );
}

export default function AdminProductCatalog() {
  return (
    <AdminProtected>
      <CatalogContent />
    </AdminProtected>
  );
}
