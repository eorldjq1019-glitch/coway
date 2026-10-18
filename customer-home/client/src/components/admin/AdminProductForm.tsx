import { useState, useEffect } from "react";
import { Save, RotateCcw, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { DEFAULT_FORM, type ProductFormData } from "./AdminProductFormTypes";
import { clampSizeScale } from "@shared/sceneAnchorTypes";
import { AdminProductFormBasic } from "./AdminProductFormBasic";
import { AdminProductFormPricingAndSpecs } from "./AdminProductFormPricingAndSpecs";
import { AdminProductDetailTab } from "./AdminProductDetailTab";
import { AdminProductFormI18n } from "./AdminProductFormI18n";
import { AdminProductVariantsTab } from "./AdminProductVariantsTab";
import { AdminProductSceneImagesTab } from "./AdminProductSceneImagesTab";
import { AdminProductPriceTableTab } from "./AdminProductPriceTableTab";
import { AdminProductPromotionsTab } from "./AdminProductPromotionsTab";
import { AdminProductImagePicker } from "./AdminProductImagePicker";
import { productPricingWarnings } from "@/lib/productPricingWarnings";
import { resolveMonthlyFee } from "@/lib/productFormFee";
import { PRODUCT_FORM_TEXT } from "@/lib/productFormText";
import { ProductAutoMatchButton } from "./ProductAutoMatchButton";
import { clampDetailImages, normalizeSpecs } from "./productDetailForm.logic";
import type { DbCatalogProduct } from "../../../../server/db/catalogTypes";

interface Props {
  initialProduct: DbCatalogProduct | null;
  onSuccess: () => void;
  onCancel: () => void;
  canR2?: boolean;
}

type FormTab = "basic" | "variants" | "detail" | "sceneImages" | "priceTable" | "promotions";

export function buildDimensionsPayload(raw: any): { widthMm?: number; heightMm?: number; depthMm?: number } | null {
  if (!raw || typeof raw !== "object") return null;
  const p = (v: unknown) => { const n = typeof v === "number" ? v : (typeof v === "string" && v.trim() !== "" ? Number(v.trim()) : NaN); return Number.isInteger(n) && n > 0 ? n : undefined; };
  const w = p(raw.widthMm), h = p(raw.heightMm), d = p(raw.depthMm);
  return (w !== undefined || h !== undefined || d !== undefined) ? { ...(w !== undefined && { widthMm: w }), ...(h !== undefined && { heightMm: h }), ...(d !== undefined && { depthMm: d }) } : null;
}

export function normalizeI18nPayload(raw: any): Record<string, { name?: string; spec1?: string; spec2?: string }> {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, { name?: string; spec1?: string; spec2?: string }> = {};
  for (const l of ["en", "ms", "th", "id", "vi", "zh", "ja"] as const) {
    const e = raw[l]; if (!e || typeof e !== "object") continue;
    const clean: { name?: string; spec1?: string; spec2?: string } = {};
    for (const f of ["name", "spec1", "spec2"] as const) { if (typeof e[f] === "string" && e[f].trim().length > 0) clean[f] = e[f].trim(); }
    if (Object.keys(clean).length > 0) out[l] = clean;
  }
  return out;
}

export function AdminProductForm({ initialProduct, onSuccess, onCancel, canR2 = false }: Props) {
  const [formData, setFormData] = useState<ProductFormData>(DEFAULT_FORM);
  const [activeTab, setActiveTab] = useState<FormTab>("basic");
  const [isUploading, setIsUploading] = useState(false);
  const isEditing = Boolean(initialProduct);
  const utils = trpc.useUtils();

  useEffect(() => {
    if (initialProduct) {
      setFormData({
        id: initialProduct.id, sceneId: initialProduct.sceneId || "living", name: initialProduct.name || "",
        category: initialProduct.category || "정수기", model: initialProduct.model || "",
        manufacturerModelNumber: initialProduct.manufacturerModelNumber ?? "", powerConsumption: initialProduct.powerConsumption ?? "",
        powerValue: typeof initialProduct.powerValue === "number" ? initialProduct.powerValue : "",
        powerUnit: initialProduct.powerUnit ?? "", installationConditions: initialProduct.installationConditions ?? "",
        badge: initialProduct.badge ?? "", image: initialProduct.image || "",
        spec1: initialProduct.specs?.[0] ?? "", spec2: initialProduct.specs?.[1] ?? "", description: initialProduct.description ?? "",
        monthlyFee: initialProduct.monthlyFee ?? 0,
        plan3: initialProduct.rentalPlans?.["3년"] ?? "", plan5: initialProduct.rentalPlans?.["5년"] ?? "",
        plan7: initialProduct.rentalPlans?.["7년"] ?? "", plan9: initialProduct.rentalPlans?.["9년"] ?? "",
        placementLabel: initialProduct.placementLabel ?? "", size: initialProduct.size || "clamp(130px, 17vw, 260px)",
        sizeScale: clampSizeScale((initialProduct as any).sizeScale),
        tags: Array.isArray(initialProduct.tags) ? initialProduct.tags.join(", ") : "",
        visible: Boolean(initialProduct.visible), sortOrder: initialProduct.sortOrder ?? 0,
        desktopLeft: initialProduct.positions?.desktop?.left ?? 50, desktopTop: initialProduct.positions?.desktop?.top ?? 50,
        tabletLeft: initialProduct.positions?.tablet?.left ?? 50, tabletTop: initialProduct.positions?.tablet?.top ?? 50,
        mobileLeft: initialProduct.positions?.mobile?.left ?? 50, mobileTop: initialProduct.positions?.mobile?.top ?? 50,
        dimensions: (initialProduct as any).dimensions ?? {},
        i18n: initialProduct.i18n ?? {}, status: (initialProduct as any).status || "active",
        variants: (initialProduct as any).variants || [], sceneImages: (initialProduct as any).sceneImages || {},
        priceTable: (initialProduct as any).priceTable, promotions: (initialProduct as any).promotions || [],
        detailImages: (initialProduct as any).detailImages ?? [], specsTable: (initialProduct as any).specsTable ?? [],
      } as any);
    } else {
      setFormData({ ...DEFAULT_FORM, dimensions: {} } as any);
    }
  }, [initialProduct]);

  const upsertMutation = trpc.products.upsert.useMutation({
    onSuccess: () => {
      toast.success(isEditing ? "제품 정보가 수정되었습니다." : "새 제품이 등록되었습니다.");
      utils.products.adminList.invalidate();
      onSuccess();
    },
    onError: (err) => {
      if (err.data?.code === "CONFLICT") {
        utils.products.adminList.invalidate();
        toast.error(PRODUCT_FORM_TEXT.conflict);
      } else {
        toast.error(err.message || "제품 저장에 실패했습니다.");
      }
    },
  });

  const warnings = productPricingWarnings({
    priceTable: formData.priceTable,
    variants: formData.variants,
    sceneImages: formData.sceneImages,
    promotions: formData.promotions,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.id.trim()) { toast.error("제품 ID를 입력하세요."); return; }
    if (!formData.name.trim()) { toast.error("제품명을 입력하세요."); return; }
    if (!formData.model.trim()) { toast.error("모델명을 입력하세요."); return; }
    if (!formData.image.trim()) { toast.error("제품 이미지를 등록하세요."); return; }

    const finalVariants = (formData.variants && formData.variants.length > 0)
      ? formData.variants
      : [{ id: "default", colorName: "기본", isDefault: true, productImage: formData.image, status: "active" as const }];

    const calcFee = resolveMonthlyFee(formData.priceTable, formData.monthlyFee);

    upsertMutation.mutate({
      expectedVersion: isEditing ? (((initialProduct as any)?.version as number | undefined) ?? 0) : undefined,
      id: formData.id.trim(), sceneId: formData.sceneId, name: formData.name.trim(), category: formData.category.trim(),
      model: formData.model.trim(), manufacturerModelNumber: formData.manufacturerModelNumber.trim() || undefined,
      powerConsumption: formData.powerConsumption.trim() || undefined, powerValue: formData.powerValue === "" ? undefined : Number(formData.powerValue),
      powerUnit: formData.powerUnit === "" ? undefined : formData.powerUnit, installationConditions: formData.installationConditions.trim() || undefined,
      badge: formData.badge === "" ? undefined : formData.badge, image: formData.image.trim(), specs: [formData.spec1.trim(), formData.spec2.trim()],
      description: formData.description.trim() || undefined, monthlyFee: calcFee, placementLabel: formData.placementLabel.trim() || undefined,
      size: formData.size.trim() || "clamp(130px, 17vw, 260px)", sizeScale: formData.sizeScale, tags: formData.tags.split(",").map((t) => t.trim()).filter(Boolean),
      visible: formData.visible, sortOrder: Number(formData.sortOrder) || 0,
      rentalPlans: { ...(formData.plan3 ? { "3년": Number(formData.plan3) } : {}), ...(formData.plan5 ? { "5년": Number(formData.plan5) } : {}), ...(formData.plan7 ? { "7년": Number(formData.plan7) } : {}), ...(formData.plan9 ? { "9년": Number(formData.plan9) } : {}) },
      positions: { desktop: { left: formData.desktopLeft, top: formData.desktopTop }, tablet: { left: formData.tabletLeft, top: formData.tabletTop }, mobile: { left: formData.mobileLeft, top: formData.mobileTop } },
      variants: finalVariants, sceneImages: formData.sceneImages as any, priceTable: formData.priceTable, promotions: formData.promotions,
      detailImages: clampDetailImages(formData.detailImages ?? []), specsTable: normalizeSpecs(formData.specsTable ?? []),
      dimensions: buildDimensionsPayload((formData as any).dimensions),
      i18n: normalizeI18nPayload(formData.i18n),
    });
  };

  const update = <K extends keyof ProductFormData>(key: K, value: ProductFormData[K]) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <form onSubmit={handleSubmit} className="admin-product-form space-y-4">
      <div className="product-form-header flex items-center justify-between border-b pb-3">
        <div>
          <h3 className="text-base font-bold">{isEditing ? `제품 수정: ${formData.name}` : "새 제품 등록"}</h3>
          <p className="text-xs text-muted-foreground">{formData.id || "ID 미지정"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canR2 && <ProductAutoMatchButton productId={formData.id} hasImage={Boolean(formData.image)} onMatched={(k) => update("image", k)} />}
          <AdminProductImagePicker category={formData.category} onSelect={(key) => update("image", key)} />
          <Button type="button" variant="outline" size="sm" onClick={onCancel}><RotateCcw size={14} /> 취소</Button>
          <Button type="submit" size="sm" disabled={upsertMutation.isPending || isUploading}>
            <Save size={14} /> {(upsertMutation.isPending || isUploading) ? ADMIN_STATE_TEXT.saving : "저장"}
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
        {[{ id: "basic", label: "기본 정보" }, { id: "variants", label: `색상 (${formData.variants?.length || 0})` }, { id: "detail", label: "상세 정보" }, { id: "priceTable", label: "가격표" }, { id: "promotions", label: `프로모션 (${formData.promotions?.length || 0})` }].map((tab) => (
          <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id as FormTab)}
            className={`pb-2 font-medium border-b-2 transition-colors ${activeTab === tab.id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "basic" && (
        <div className="product-form-grid space-y-4">
          <AdminProductFormBasic formData={formData} isEditing={isEditing} update={update} />
          <AdminProductFormPricingAndSpecs formData={formData} update={update} />
          <AdminProductFormI18n formData={formData} update={update} />
        </div>
      )}
      {activeTab === "variants" && <AdminProductVariantsTab productId={formData.id} variants={formData.variants || []} onChange={(v) => update("variants", v)} />}
      {activeTab === "detail" && <AdminProductDetailTab productId={formData.id} formData={formData} update={update} />}
      {activeTab === "sceneImages" && <AdminProductSceneImagesTab productId={isEditing ? formData.id : ""} isEditing={isEditing} variants={formData.variants || []} sceneImages={formData.sceneImages || {}} category={formData.category} onChange={(s) => update("sceneImages", s)} onUploadingChange={setIsUploading} />}
      {activeTab === "priceTable" && <AdminProductPriceTableTab priceTable={formData.priceTable || { terms: [36, 60, 72, 84], careTypes: [{ type: "visit", cycleMonths: 4, label: "방문관리" }, { type: "self", cycleMonths: 6, label: "셀프관리" }], cells: {}, autoDebitIncluded: true, version: 1 }} onChange={(p) => update("priceTable", p)} />}
      {activeTab === "promotions" && <AdminProductPromotionsTab promotions={formData.promotions || []} onChange={(p) => update("promotions", p)} />}
    </form>
  );
}
