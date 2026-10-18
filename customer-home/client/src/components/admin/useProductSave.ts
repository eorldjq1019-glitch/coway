import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { PRODUCT_FORM_TEXT } from "@/lib/productFormText";
import { useI18n } from "@/lib/i18n/useI18n";
import { hasPriceCells, resolveMonthlyFee, deriveRentalPlans } from "@/lib/productFormFee";
import {
  createInitialProductSaveFlowState,
  onSubmit as flowOnSubmit, onConfirm as flowOnConfirm,
  onSettled as flowOnSettled, onCancel as flowOnCancel,
  type ProductSaveFlowState,
} from "@/lib/productSaveFlow";
import { clampDetailImages, normalizeSpecs } from "./productDetailForm.logic";
import type { ProductFormData } from "./AdminProductFormTypes";
import type { DbCatalogProduct } from "../../../../server/db/catalogTypes";

export function buildDimensionsPayload(
  raw: unknown
): { widthMm?: number; heightMm?: number; depthMm?: number } | null {
  if (!raw || typeof raw !== "object") return null;
  const p = (v: unknown) => {
    const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.trim()) : NaN;
    return Number.isInteger(n) && n > 0 ? n : undefined;
  };
  const r = raw as Record<string, unknown>;
  const w = p(r.widthMm), h = p(r.heightMm), d = p(r.depthMm);
  return w !== undefined || h !== undefined || d !== undefined
    ? { ...(w !== undefined && { widthMm: w }), ...(h !== undefined && { heightMm: h }), ...(d !== undefined && { depthMm: d }) }
    : null;
}

export function normalizeI18nPayload(
  raw: unknown
): Record<string, { name?: string; spec1?: string; spec2?: string }> {
  if (!raw || typeof raw !== "object") return {};
  const r = raw as Record<string, unknown>;
  const out: Record<string, { name?: string; spec1?: string; spec2?: string }> = {};
  for (const l of ["en", "ms", "th", "id", "vi", "zh", "ja"] as const) {
    const e = r[l];
    if (!e || typeof e !== "object") continue;
    const clean: { name?: string; spec1?: string; spec2?: string } = {};
    for (const f of ["name", "spec1", "spec2"] as const) {
      const val = (e as Record<string, unknown>)[f];
      if (typeof val === "string" && val.trim().length > 0) clean[f] = val.trim();
    }
    if (Object.keys(clean).length > 0) out[l] = clean;
  }
  return out;
}

export function buildProductUpsertPayload(
  formData: ProductFormData,
  initialProduct: DbCatalogProduct | null
) {
  const isEditing = Boolean(initialProduct);
  const finalVariants = formData.variants && formData.variants.length > 0
    ? formData.variants
    : [{ id: "default", colorName: "기본", isDefault: true, productImage: formData.image, status: "active" as const }];

  const priced = hasPriceCells(formData.priceTable);
  const calcFee = resolveMonthlyFee(formData.priceTable, formData.monthlyFee);

  const derivedPlans = priced ? deriveRentalPlans(formData.priceTable) : {
    ...(formData.plan3 ? { "3년": Number(formData.plan3) } : {}),
    ...(formData.plan5 ? { "5년": Number(formData.plan5) } : {}),
    ...(formData.plan7 ? { "7년": Number(formData.plan7) } : {}),
    ...(formData.plan9 ? { "9년": Number(formData.plan9) } : {}),
  };

  const initialVersion = (initialProduct as { version?: number } | null)?.version;

  return {
    expectedVersion: isEditing ? (initialVersion ?? 0) : undefined,
    id: formData.id.trim(),
    sceneId: formData.sceneId,
    name: formData.name.trim(),
    category: formData.category.trim(),
    model: formData.model.trim(),
    manufacturerModelNumber: formData.manufacturerModelNumber.trim() || undefined,
    powerConsumption: formData.powerConsumption.trim() || undefined,
    powerValue: formData.powerValue === "" ? undefined : Number(formData.powerValue),
    powerUnit: formData.powerUnit === "" ? undefined : formData.powerUnit,
    installationConditions: formData.installationConditions.trim() || undefined,
    badge: formData.badge === "" ? undefined : formData.badge,
    image: formData.image.trim(),
    specs: [formData.spec1.trim(), formData.spec2.trim()] as [string, string],
    description: formData.description.trim() || undefined,
    monthlyFee: calcFee,
    placementLabel: formData.placementLabel.trim() || undefined,
    size: formData.size.trim() || "clamp(130px, 17vw, 260px)",
    sizeScale: formData.sizeScale,
    tags: formData.tags.split(",").map((t) => t.trim()).filter(Boolean),
    visible: formData.visible,
    sortOrder: Number(formData.sortOrder) || 0,
    rentalPlans: derivedPlans,
    positions: {
      desktop: { left: formData.desktopLeft, top: formData.desktopTop },
      tablet: { left: formData.tabletLeft, top: formData.tabletTop },
      mobile: { left: formData.mobileLeft, top: formData.mobileTop },
    },
    variants: finalVariants,
    sceneImages: formData.sceneImages as any,
    priceTable: formData.priceTable,
    promotions: formData.promotions,
    detailImages: clampDetailImages(formData.detailImages ?? []),
    specsTable: normalizeSpecs(formData.specsTable ?? []),
    dimensions: buildDimensionsPayload((formData as { dimensions?: unknown }).dimensions),
    i18n: normalizeI18nPayload(formData.i18n),
  };
}

export function shouldShowSaveConfirm(
  initialProduct: DbCatalogProduct | null,
  formData: ProductFormData
): boolean {
  const initialVisible = initialProduct ? (initialProduct.visible ?? true) : false;
  const currentVisible = formData.visible ?? true;
  return Boolean(initialVisible || currentVisible);
}

interface UseProductSaveOptions {
  initialProduct: DbCatalogProduct | null;
  initialFormData: ProductFormData;
  onSuccess: () => void;
}

export function useProductSave({ initialProduct, initialFormData, onSuccess }: UseProductSaveOptions) {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const isEditing = Boolean(initialProduct);

  const [flowState, setFlowState] = useState<
    ProductSaveFlowState<ReturnType<typeof buildProductUpsertPayload>>
  >(createInitialProductSaveFlowState);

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
    onSettled: () => setFlowState(flowOnSettled),
  });

  const requestSave = (currentFormData: ProductFormData) => {
    if (!currentFormData.id.trim()) { toast.error("제품 ID를 입력하세요."); return; }
    if (!currentFormData.name.trim()) { toast.error("제품명을 입력하세요."); return; }
    if (!currentFormData.model.trim()) { toast.error("모델명을 입력하세요."); return; }
    if (!currentFormData.image.trim()) { toast.error("제품 이미지를 등록하세요."); return; }

    const currentPayload = buildProductUpsertPayload(currentFormData, initialProduct);
    const initialPayload = isEditing ? buildProductUpsertPayload(initialFormData, initialProduct) : null;
    const needConfirm = shouldShowSaveConfirm(initialProduct, currentFormData);

    const result = flowOnSubmit(flowState, { isEditing, needConfirm, currentPayload, initialPayload });
    if (result.action === "no_changes") {
      toast.info(t("admin.productForm.noChanges") || "바뀐 내용이 없습니다");
      return;
    }
    if (result.action === "confirm") {
      setFlowState(result.nextState);
      return;
    }
    if (result.action === "save" && result.snapshot) {
      setFlowState(result.nextState);
      upsertMutation.mutate(result.snapshot);
    }
  };

  const handleConfirm = () => {
    const result = flowOnConfirm(flowState);
    if (result.snapshot) {
      setFlowState(result.nextState);
      upsertMutation.mutate(result.snapshot);
    }
  };

  const handleCancel = () => setFlowState(flowOnCancel);

  return {
    requestSave,
    handleConfirm,
    handleCancel,
    isConfirmOpen: flowState.status === "confirming",
    pendingChanges: flowState.status === "confirming" ? flowState.changes : [],
    isSaving: upsertMutation.isPending || flowState.status === "saving",
  };
}
