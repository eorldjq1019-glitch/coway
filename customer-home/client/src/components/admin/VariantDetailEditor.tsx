import { Trash2, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdminProductImageUpload } from "./AdminProductImageUpload";
import type { Variant } from "../../../../shared/pricing";

interface Props {
  cur: Variant;
  variants: Variant[];
  activeIdx: number;
  productId: string;
  kindLabel: string;
  currentKind: string;
  onChange: (variants: Variant[]) => void;
  updateVariant: (index: number, patch: Partial<Variant>) => void;
  setDefault: (index: number) => void;
  removeVariant: (index: number) => void;
}

/**
 * 변형 하나의 세부 편집.
 * 목록 파일이 200줄을 넘어 여기로 분리했다(동작 변경 없음).
 */
export function VariantDetailEditor({
  cur, variants, activeIdx, productId, kindLabel, currentKind,
  onChange, updateVariant, setDefault, removeVariant,
}: Props) {
  return (
    <div className="md:col-span-2 space-y-4 p-4 border rounded-lg bg-card">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">{kindLabel} 편집</span>
          {cur.isDefault ? (
            <span className="text-xs text-[var(--admin-success-text)] flex items-center gap-1">
              <CheckCircle className="w-3.5 h-3.5" /> 대표(기본) {kindLabel}
            </span>
          ) : (
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setDefault(activeIdx)}>
              대표 {kindLabel}으로 지정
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
          <Label className="text-xs">구분 *</Label>
          <select
            value={(cur as { variantKind?: string }).variantKind ?? "color"}
            onChange={(e) => {
              const kind = e.target.value as "color" | "size" | "capacity";
              // 구분은 라인업 전체가 같아야 한다. 섞이면 고객 화면 제목이 흔들린다.
              onChange(variants.map((v) => ({ ...v, variantKind: kind })));
            }}
            className="w-full h-9 mt-1 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
          >
            <option value="color">색상별</option>
            <option value="size">사이즈별</option>
            <option value="capacity">용량별</option>
          </select>
        </div>
        <div>
          <Label className="text-xs">{kindLabel} 이름 *</Label>
          <Input
            value={cur.colorName}
            onChange={(e) => updateVariant(activeIdx, { colorName: e.target.value })}
            placeholder={currentKind === "size" ? "예: 퀸" : currentKind === "capacity" ? "예: 5.5L" : "예: 스노우 화이트"}
            className="mt-1"
          />
        </div>
        <div>
          <Label className="text-xs">상태</Label>
          <select
            value={cur.status || "active"}
            onChange={(e) => updateVariant(activeIdx, { status: e.target.value as Variant["status"] })}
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
  );
}
