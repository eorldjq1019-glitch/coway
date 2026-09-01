import { useState, useEffect } from "react";
import { Save, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { DEFAULT_FORM, type ProductFormData } from "./AdminProductFormTypes";
import { AdminProductFormBasic } from "./AdminProductFormBasic";
import { AdminProductFormPricingAndSpecs } from "./AdminProductFormPricingAndSpecs";
import { AdminProductFormPlacement } from "./AdminProductFormPlacement";
import { AdminProductFormI18n } from "./AdminProductFormI18n";
import type { DbCatalogProduct } from "../../../../server/db/catalogTypes";

interface Props {
  initialProduct: DbCatalogProduct | null;
  onSuccess: () => void;
  onCancel: () => void;
}

export function AdminProductForm({ initialProduct, onSuccess, onCancel }: Props) {
  const [formData, setFormData] = useState<ProductFormData>(DEFAULT_FORM);
  const isEditing = Boolean(initialProduct);
  const utils = trpc.useUtils();

  useEffect(() => {
    if (initialProduct) {
      setFormData({
        id: initialProduct.id,
        sceneId: initialProduct.sceneId || "living",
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
        tags: Array.isArray(initialProduct.tags) ? initialProduct.tags.join(", ") : "",
        visible: Boolean(initialProduct.visible),
        sortOrder: initialProduct.sortOrder ?? 0,
        desktopLeft: initialProduct.positions?.desktop?.left ?? 50,
        desktopTop: initialProduct.positions?.desktop?.top ?? 50,
        tabletLeft: initialProduct.positions?.tablet?.left ?? 50,
        tabletTop: initialProduct.positions?.tablet?.top ?? 50,
        mobileLeft: initialProduct.positions?.mobile?.left ?? 50,
        mobileTop: initialProduct.positions?.mobile?.top ?? 50,
        i18n: initialProduct.i18n ?? {},
      });
    } else {
      setFormData(DEFAULT_FORM);
    }
  }, [initialProduct]);

  const upsertMutation = trpc.products.upsert.useMutation({
    onSuccess: () => {
      toast.success(isEditing ? "제품 정보가 수정되었습니다." : "새 제품이 등록되었습니다.");
      utils.products.adminList.invalidate();
      onSuccess();
    },
    onError: (err) => {
      toast.error(err.message || "제품 저장에 실패했습니다.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.id.trim()) { toast.error("제품 ID를 입력하세요."); return; }
    if (!formData.name.trim()) { toast.error("제품명을 입력하세요."); return; }
    if (!formData.model.trim()) { toast.error("모델명을 입력하세요."); return; }
    if (!formData.image.trim()) { toast.error("제품 이미지 URL을 입력하거나 이미지를 업로드하세요."); return; }
    if (formData.monthlyFee === "" || Number(formData.monthlyFee) < 0) { toast.error("유효한 월 렌탈료를 입력하세요."); return; }

    const rentalPlans: Record<string, number> = {};
    if (formData.plan3 !== "" && Number(formData.plan3) >= 0) rentalPlans["3년"] = Number(formData.plan3);
    if (formData.plan5 !== "" && Number(formData.plan5) >= 0) rentalPlans["5년"] = Number(formData.plan5);
    if (formData.plan7 !== "" && Number(formData.plan7) >= 0) rentalPlans["7년"] = Number(formData.plan7);
    if (formData.plan9 !== "" && Number(formData.plan9) >= 0) rentalPlans["9년"] = Number(formData.plan9);

    const tagsArray = formData.tags.split(",").map((t) => t.trim()).filter(Boolean);

    upsertMutation.mutate({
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
      specs: [formData.spec1.trim(), formData.spec2.trim()],
      description: formData.description.trim() || undefined,
      monthlyFee: Number(formData.monthlyFee),
      rentalPlans: Object.keys(rentalPlans).length > 0 ? rentalPlans : undefined,
      placementLabel: formData.placementLabel.trim() || undefined,
      size: formData.size.trim() || "clamp(130px, 17vw, 260px)",
      tags: tagsArray.length > 0 ? tagsArray : undefined,
      visible: formData.visible,
      sortOrder: Number(formData.sortOrder) || 0,
      positions: {
        desktop: { left: Number(formData.desktopLeft) || 50, top: Number(formData.desktopTop) || 50 },
        tablet: { left: Number(formData.tabletLeft) || 50, top: Number(formData.tabletTop) || 50 },
        mobile: { left: Number(formData.mobileLeft) || 50, top: Number(formData.mobileTop) || 50 },
      },
    });
  };

  const update = <K extends keyof ProductFormData>(key: K, value: ProductFormData[K]) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <form onSubmit={handleSubmit} className="admin-product-form">
      <div className="product-form-header">
        <div>
          <h3>{isEditing ? `제품 수정: ${initialProduct?.name ?? formData.name}` : "새 제품 등록"}</h3>
          <p>{isEditing ? `ID: ${formData.id}` : "고객 홈투어 쇼룸에 노출될 새 제품 정보를 입력합니다."}</p>
        </div>
        <div className="product-form-header-actions">
          <Button type="button" variant="outline" size="sm" onClick={onCancel}>
            <RotateCcw size={14} /> 취소
          </Button>
          <Button type="submit" size="sm" disabled={upsertMutation.isPending}>
            <Save size={14} /> {upsertMutation.isPending ? "저장 중..." : isEditing ? "수정 완료" : "제품 등록"}
          </Button>
        </div>
      </div>

      <div className="product-form-grid">
        <AdminProductFormBasic formData={formData} isEditing={isEditing} update={update} />
        <AdminProductFormPricingAndSpecs formData={formData} update={update} />
        <AdminProductFormPlacement formData={formData} update={update} />
        <AdminProductFormI18n formData={formData} update={update} />
      </div>
    </form>
  );
}
