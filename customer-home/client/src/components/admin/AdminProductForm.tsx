import { useState, useEffect } from "react";
import { Save, RotateCcw, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { DEFAULT_FORM, type ProductFormData } from "./AdminProductFormTypes";
import { clampSizeScale } from "@shared/sceneAnchorTypes";
import { AdminProductFormBasic } from "./AdminProductFormBasic";
import { AdminProductFormPricingAndSpecs } from "./AdminProductFormPricingAndSpecs";
import { AdminProductDetailTab } from "./AdminProductDetailTab";
import { AdminProductFormI18n } from "./AdminProductFormI18n";
import { AdminProductVariantsTab } from "./AdminProductVariantsTab";
import { AdminProductPriceTableTab } from "./AdminProductPriceTableTab";
import { AdminProductPromotionsTab } from "./AdminProductPromotionsTab";
import { AdminProductImagePicker } from "./AdminProductImagePicker";
import { AdminProductPublishToggle } from "./AdminProductPublishToggle";
import { AdminProductSaveConfirm } from "./AdminProductSaveConfirm";
import { productPricingWarnings } from "@/lib/productPricingWarnings";
import { ProductAutoMatchButton } from "./ProductAutoMatchButton";
import { useProductSave } from "./useProductSave";
import { AdminStorefrontLink } from "./AdminStorefrontLink";
import { AdminLegacySceneFields } from "./AdminLegacySceneFields";
import { AdminProductFormPlacement } from "./AdminProductFormPlacement";
import { AdminProductSceneImagesTab } from "./AdminProductSceneImagesTab";
import { LegacyShowroomFold } from "./LegacyShowroomFold";
import { LEGACY_SHOWROOM_TEXTS } from "@/lib/legacyShowroomTexts";
import type { DbCatalogProduct } from "../../../../server/db/catalogTypes";

export { buildDimensionsPayload, normalizeI18nPayload } from "./useProductSave";

interface Props {
  initialProduct: DbCatalogProduct | null;
  onSuccess: () => void;
  onCancel: () => void;
  canR2?: boolean;
}

type FormTab = "basic" | "variants" | "detail" | "priceTable" | "promotions" | "sceneImages";

export function AdminProductForm({ initialProduct, onSuccess, onCancel, canR2 = false }: Props) {
  const [formData, setFormData] = useState<ProductFormData>({ ...DEFAULT_FORM, sceneId: "" });
  const [initialFormData, setInitialFormData] = useState<ProductFormData>({ ...DEFAULT_FORM, sceneId: "" });
  const [activeTab, setActiveTab] = useState<FormTab>("basic");
  const [isUploading, setIsUploading] = useState(false);
  const isEditing = Boolean(initialProduct);

  const saveState = useProductSave({
    initialProduct,
    initialFormData,
    onSuccess,
  });

  useEffect(() => {
    if (initialProduct) {
      const nextData: ProductFormData = {
        id: initialProduct.id,
        sceneId: initialProduct.sceneId || "",
        name: initialProduct.name || "",
        category: initialProduct.category || "정수기",
        model: initialProduct.model || "",
        manufacturerModelNumber: initialProduct.manufacturerModelNumber ?? "",
        powerConsumption: initialProduct.powerConsumption ?? "",
        powerValue: typeof initialProduct.powerValue === "number" ? initialProduct.powerValue : "",
        powerUnit: initialProduct.powerUnit ?? "",
        installationConditions: initialProduct.installationConditions ?? "",
        badge: initialProduct.badge ?? "",
        image: initialProduct.image || "",
        spec1: initialProduct.specs?.[0] ?? "",
        spec2: initialProduct.specs?.[1] ?? "",
        description: initialProduct.description ?? "",
        monthlyFee: initialProduct.monthlyFee ?? 0,
        plan3: initialProduct.rentalPlans?.["3년"] ?? "",
        plan5: initialProduct.rentalPlans?.["5년"] ?? "",
        plan7: initialProduct.rentalPlans?.["7년"] ?? "",
        plan9: initialProduct.rentalPlans?.["9년"] ?? "",
        placementLabel: initialProduct.placementLabel ?? "",
        size: initialProduct.size || "clamp(130px, 17vw, 260px)",
        sizeScale: clampSizeScale((initialProduct as any).sizeScale),
        tags: Array.isArray(initialProduct.tags) ? initialProduct.tags.join(", ") : "",
        visible: initialProduct.visible === undefined ? true : Boolean(initialProduct.visible),
        sortOrder: initialProduct.sortOrder ?? 0,
        desktopLeft: initialProduct.positions?.desktop?.left ?? 50,
        desktopTop: initialProduct.positions?.desktop?.top ?? 50,
        tabletLeft: initialProduct.positions?.tablet?.left ?? 50,
        tabletTop: initialProduct.positions?.tablet?.top ?? 50,
        mobileLeft: initialProduct.positions?.mobile?.left ?? 50,
        mobileTop: initialProduct.positions?.mobile?.top ?? 50,
        dimensions: (initialProduct as any).dimensions ?? {},
        i18n: initialProduct.i18n ?? {},
        status: (initialProduct as any).status || "active",
        variants: (initialProduct as any).variants || [],
        sceneImages: (initialProduct as any).sceneImages || {},
        priceTable: (initialProduct as any).priceTable,
        promotions: (initialProduct as any).promotions || [],
        detailImages: (initialProduct as any).detailImages ?? [],
        specsTable: (initialProduct as any).specsTable ?? [],
      } as any;
      setFormData(nextData);
      setInitialFormData(nextData);
    } else {
      const nextData = { ...DEFAULT_FORM, sceneId: "", dimensions: {} } as any;
      setFormData(nextData);
      setInitialFormData(nextData);
    }
  }, [initialProduct]);

  const warnings = productPricingWarnings({
    priceTable: formData.priceTable,
    variants: formData.variants,
    promotions: formData.promotions,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveState.requestSave(formData);
  };

  const update = <K extends keyof ProductFormData>(key: K, value: ProductFormData[K]) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <form onSubmit={handleSubmit} className="admin-product-form space-y-4">
      <div className="product-form-header flex items-center justify-between border-b pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold">{isEditing ? `제품 수정: ${formData.name}` : "새 제품 등록"}</h3>
            {formData.id ? (
              <AdminStorefrontLink href={`/product/${formData.id}`} disabled={!formData.visible} />
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">{formData.id || "ID 미지정"}</p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          {canR2 && <ProductAutoMatchButton productId={formData.id} hasImage={Boolean(formData.image)} onMatched={(k) => update("image", k)} />}
          <AdminProductImagePicker category={formData.category} onSelect={(key) => update("image", key)} />
          <AdminProductPublishToggle checked={formData.visible} onChange={(v) => update("visible", v)} disabled={saveState.isSaving} />
          <Button type="button" variant="outline" size="sm" onClick={onCancel}><RotateCcw size={14} /> 취소</Button>
          <Button type="submit" size="sm" disabled={saveState.isSaving || isUploading}>
            <Save size={14} /> {(saveState.isSaving || isUploading) ? ADMIN_STATE_TEXT.saving : "저장"}
          </Button>
        </div>
      </div>

      {warnings.length > 0 && (
        <div className="p-3 bg-[var(--admin-warning-soft)] border border-[var(--admin-warning-border)] rounded-md text-xs text-[var(--admin-warning-text)] space-y-1">
          <div className="font-semibold flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" /> 설정 주의사항 ({warnings.length}건)</div>
          {warnings.map((w, idx) => <div key={idx} className="text-[11px]">• {w.message}</div>)}
        </div>
      )}

      <div className="flex flex-wrap border-b text-sm gap-4 gap-y-1">
        {[{ id: "basic", label: "기본 정보" }, { id: "variants", label: `색상 (${formData.variants?.length || 0})` }, { id: "detail", label: "상세 정보" }, { id: "priceTable", label: "가격표" }, { id: "promotions", label: `프로모션 (${formData.promotions?.length || 0})` }, { id: "sceneImages", label: LEGACY_SHOWROOM_TEXTS.sceneTabLabel }].map((tab) => (
          <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id as FormTab)}
            className={`pb-2 font-medium border-b-2 transition-colors ${activeTab === tab.id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "basic" && (
        <div className="product-form-grid space-y-4">
          <AdminProductFormBasic formData={formData} isEditing={isEditing} update={update} />
          <AdminProductFormPricingAndSpecs formData={formData} update={update} onNavigatePriceTable={() => setActiveTab("priceTable")} />
          <AdminProductFormI18n formData={formData} update={update} />
          <LegacyShowroomFold>
            <AdminLegacySceneFields formData={formData} update={update} isEditing={isEditing} onUploadingChange={setIsUploading} />
            <AdminProductFormPlacement formData={formData} update={update} />
          </LegacyShowroomFold>
        </div>
      )}
      {activeTab === "variants" && <AdminProductVariantsTab productId={formData.id} variants={formData.variants || []} onChange={(v) => update("variants", v)} />}
      {activeTab === "detail" && <AdminProductDetailTab productId={formData.id} formData={formData} update={update} />}
      {activeTab === "priceTable" && <AdminProductPriceTableTab priceTable={formData.priceTable || { terms: [36, 60, 72, 84], careTypes: [{ type: "visit", cycleMonths: 4, label: "방문관리" }, { type: "self", cycleMonths: 6, label: "셀프관리" }], cells: {}, autoDebitIncluded: true, version: 1 }} onChange={(p) => update("priceTable", p)} />}
      {activeTab === "promotions" && <AdminProductPromotionsTab promotions={formData.promotions || []} onChange={(p) => update("promotions", p)} />}
      {activeTab === "sceneImages" && (
        <AdminProductSceneImagesTab
          productId={isEditing ? formData.id : ""}
          isEditing={isEditing}
          variants={formData.variants || []}
          sceneImages={formData.sceneImages || {}}
          category={formData.category}
          onChange={(s) => update("sceneImages", s)}
          onUploadingChange={setIsUploading}
        />
      )}

      <AdminProductSaveConfirm
        isOpen={saveState.isConfirmOpen}
        changes={saveState.pendingChanges}
        isSubmitting={saveState.isSaving}
        onConfirm={saveState.handleConfirm}
        onCancel={saveState.handleCancel}
      />
    </form>
  );
}
