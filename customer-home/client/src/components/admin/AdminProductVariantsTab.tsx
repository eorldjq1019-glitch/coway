import { useState } from "react";
import { Plus, Trash2, CheckCircle, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdminProductImageUpload } from "./AdminProductImageUpload";
import type { Variant } from "../../../../shared/pricing";

interface Props {
  productId: string;
  variants: Variant[];
  onChange: (variants: Variant[]) => void;
}

export function AdminProductVariantsTab({ productId, variants, onChange }: Props) {
  const [activeIdx, setActiveIdx] = useState(0);

  const addVariant = () => {
    const id = `var_${Date.now()}`;
    const newVariant: Variant = {
      id,
      colorName: `색상 ${variants.length + 1}`,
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
          <h3 className="text-base font-semibold text-foreground">색상 라인업 및 단독 사진</h3>
          <p className="text-xs text-muted-foreground">
            고객이 쇼룸에서 선택할 색상과 단독 누끼 컷을 등록합니다. (단종: discontinued, 품절: soldout)
          </p>
        </div>
        <Button size="sm" onClick={addVariant} className="gap-1.5">
          <Plus className="w-4 h-4" /> 색상 추가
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
                        ? "bg-amber-500"
                        : v.status === "discontinued"
                        ? "bg-muted-foreground"
                        : "bg-emerald-500"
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
                  {v.status === "soldout" && <span className="text-[10px] text-amber-600">품절</span>}
                  {v.status === "discontinued" && <span className="text-[10px] text-muted-foreground">단종</span>}
                </div>
              </div>
            ))}
          </div>

          {/* 우측 세부 편집 */}
          {cur && (
            <div className="md:col-span-2 space-y-4 p-4 border rounded-lg bg-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">색상 편집</span>
                  {cur.isDefault ? (
                    <span className="text-xs text-emerald-600 flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" /> 대표(기본) 색상
                    </span>
                  ) : (
                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setDefault(activeIdx)}>
                      대표 색상으로 지정
                    </Button>
                  )}
                </div>
                {variants.length > 1 && (
                  <Button size="sm" variant="ghost" className="text-destructive h-7 w-7 p-0" onClick={() => removeVariant(activeIdx)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs">색상 이름 *</Label>
                  <Input
                    value={cur.colorName}
                    onChange={(e) => updateVariant(activeIdx, { colorName: e.target.value })}
                    placeholder="예: 스노우 화이트"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">상태</Label>
                  <select
                    value={cur.status || "active"}
                    onChange={(e) => updateVariant(activeIdx, { status: e.target.value as any })}
                    className="w-full h-9 mt-1 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                  >
                    <option value="active">판매중 (active)</option>
                    <option value="soldout">품절 (soldout)</option>
                    <option value="discontinued">단종 (discontinued)</option>
                  </select>
                </div>
              </div>

              <div>
                <Label className="text-xs">별칭 (쉼표 구분 - 파일명 자동 매칭용)</Label>
                <Input
                  value={(cur.aliases || []).join(", ")}
                  onChange={(e) =>
                    updateVariant(activeIdx, {
                      aliases: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                    })
                  }
                  placeholder="예: white, 화이트, snow, 백색"
                  className="mt-1"
                />
              </div>

              <div>
                <Label className="text-xs">단독 누끼 제품 사진 (PNG 권장)</Label>
                <div className="mt-1.5">
                  <AdminProductImageUpload
                    entityId={`${productId}-${cur.id}`}
                    currentImage={cur.productImage || ""}
                    onImageChange={(url) => updateVariant(activeIdx, { productImage: url })}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
