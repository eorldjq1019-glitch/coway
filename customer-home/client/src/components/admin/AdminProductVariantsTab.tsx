import { useState } from "react";
import { Plus, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VariantDetailEditor } from "./VariantDetailEditor";
import type { Variant } from "../../../../shared/pricing";
import { VARIANT_KIND_LABELS } from "@shared/variantLabel";

interface Props {
  productId: string;
  variants: Variant[];
  onChange: (variants: Variant[]) => void;
}

export function AdminProductVariantsTab({ productId, variants, onChange }: Props) {
  const [activeIdx, setActiveIdx] = useState(0);

  // 이미 있는 변형의 구분을 따라간다. 사이즈 라인업에 색상을 섞어 넣지 않도록.
  const currentKind = (variants[0] as any)?.variantKind ?? "color";
  const kindLabel = VARIANT_KIND_LABELS[currentKind as "color" | "size" | "capacity"] ?? "색상";

  const addVariant = () => {
    const id = `var_${Date.now()}`;
    const newVariant: Variant = {
      id,
      colorName: `${kindLabel} ${variants.length + 1}`,
      variantKind: currentKind,
      aliases: [],
      productImage: "",
      isDefault: variants.length === 0,
      status: "active",
    };
    onChange([...variants, newVariant]);
    setActiveIdx(variants.length);
  };

  const removeVariant = (index: number) => {
    const target = variants[index];
    const next = variants.filter((_, i) => i !== index);
    if (target.isDefault && next.length > 0) {
      next[0].isDefault = true;
    }
    onChange(next);
    setActiveIdx(Math.max(0, index - 1));
  };

  const setDefault = (index: number) => {
    const next = variants.map((v, i) => ({
      ...v,
      isDefault: i === index,
    }));
    onChange(next);
  };

  const updateVariant = (index: number, patch: Partial<Variant>) => {
    const next = [...variants];
    next[index] = { ...next[index], ...patch };
    onChange(next);
  };

  const cur = variants[activeIdx];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b pb-3">
        <div>
          <h3 className="text-base font-semibold text-foreground">{kindLabel} 라인업 및 단독 사진</h3>
          <p className="text-xs text-muted-foreground">
            고객이 스토어에서 고를 색상과 단독 누끼 컷을 등록합니다. (단종: discontinued, 품절: soldout)
          </p>
        </div>
        <Button size="sm" onClick={addVariant} className="gap-1.5">
          <Plus className="w-4 h-4" /> {kindLabel} 추가
        </Button>
      </div>

      {variants.length === 0 ? (
        <div className="p-8 text-center border rounded-lg bg-muted/20">
          <AlertCircle className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
          <p className="text-sm font-medium">등록된 색상이 없습니다.</p>
          <p className="text-xs text-muted-foreground mt-1">저장 시 기본 색상 1개가 자동 생성됩니다.</p>
          <Button size="sm" variant="outline" onClick={addVariant} className="mt-3">
            기본 색상 생성
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* 좌측 리스트 */}
          <div className="space-y-2">
            {variants.map((v, idx) => (
              <div
                key={v.id}
                onClick={() => setActiveIdx(idx)}
                className={`flex items-center justify-between p-3 rounded-md border text-sm cursor-pointer transition-colors ${
                  idx === activeIdx ? "border-primary bg-primary/5 font-medium" : "hover:bg-muted/40"
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <span
                    className={`w-3 h-3 rounded-full ${
                      v.status === "soldout"
                        ? "bg-[var(--admin-warning)]"
                        : v.status === "discontinued"
                        ? "bg-muted-foreground"
                        : "bg-[var(--admin-success)]"
                    }`}
                  />
                  <span className="truncate">{v.colorName || "이름 미정"}</span>
                  {v.isDefault && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-bold">
                      기본
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {v.status === "soldout" && <span className="text-[10px] text-[var(--admin-warning-text)]">품절</span>}
                  {v.status === "discontinued" && <span className="text-[10px] text-muted-foreground">단종</span>}
                </div>
              </div>
            ))}
          </div>

          {/* 우측 세부 편집 */}
          {cur && (
            <VariantDetailEditor
              cur={cur}
              variants={variants}
              activeIdx={activeIdx}
              productId={productId}
              kindLabel={kindLabel}
              currentKind={currentKind}
              onChange={onChange}
              updateVariant={updateVariant}
              setDefault={setDefault}
              removeVariant={removeVariant}
            />
          )}
        </div>
      )}
    </div>
  );
}
