import React, { useState, useEffect } from "react";
import { Ruler, X, Sparkles, User, FileText, Milk } from "lucide-react";
import { isDimensionsValid } from "@/lib/roomPlacer";
import { track } from "@/lib/track";
import { Button } from "@/components/ui/button";

interface Props {
  product: any;
  selectedVariant?: any;
  onClose?: () => void;
}

type RefType = "water2l" | "a4" | "human";

const REF_OBJECTS: Record<RefType, { label: string; heightMm: number; icon: any }> = {
  water2l: { label: "생수 2L (31cm)", heightMm: 310, icon: Milk },
  a4: { label: "A4 용지 (29.7cm)", heightMm: 297, icon: FileText },
  human: { label: "성인 실루엣 (170cm)", heightMm: 1700, icon: User },
};

export function SizeCompareOverlay(props: Props) {
  // 치수가 없거나 불완전하면 버튼 및 오버레이 자체를 렌더하지 않음 (규칙 3b)
  if (!props.product || !isDimensionsValid(props.product.dimensions)) {
    return null;
  }

  return <SizeCompareOverlayBody {...props} />;
}

function SizeCompareOverlayBody({ product, selectedVariant, onClose }: Props) {
  const dims = product.dimensions;
  const [selectedRef, setSelectedRef] = useState<RefType>(
    dims.heightMm > 800 ? "human" : "water2l"
  );

  useEffect(() => {
    track("step", "size_compare", { productId: product.id, ref: selectedRef });
  }, [product.id, selectedRef]);

  const refObj = REF_OBJECTS[selectedRef];
  const maxHeightMm = Math.max(dims.heightMm, refObj.heightMm);

  const productScaleHeight = Math.round((dims.heightMm / maxHeightMm) * 160);
  const refScaleHeight = Math.round((refObj.heightMm / maxHeightMm) * 160);

  const imgUrl = selectedVariant?.productImage || product.image || "/products/coway_purifier.png";


  return (
    <div className="p-3.5 bg-card border rounded-xl space-y-3 text-xs shadow-sm">
      <div className="flex items-center justify-between border-b pb-2">
        <div className="flex items-center gap-1.5 font-bold text-foreground">
          <Ruler size={14} className="text-primary" />
          <span>실제 크기 비교 (축척 1:1)</span>
        </div>
        {onClose && (
          <button onClick={onClose} className="p-1 rounded-full text-muted-foreground hover:bg-muted">
            <X size={14} />
          </button>
        )}
      </div>

      {/* 수치 표기 (cm) */}
      <div className="flex justify-between items-center bg-muted/30 p-2 rounded-lg font-mono text-[11px]">
        <span className="text-muted-foreground">실제 제품 치수</span>
        <strong className="text-foreground">
          가로 {(dims.widthMm / 10).toFixed(1)} × 깊이 {(dims.depthMm / 10).toFixed(1)} × 높이 {(dims.heightMm / 10).toFixed(1)} cm
        </strong>
      </div>

      {/* 축척 비교 뷰 */}
      <div className="flex items-end justify-center gap-8 py-4 h-48 bg-muted/10 rounded-lg border">
        {/* 제품 */}
        <div className="flex flex-col items-center gap-1.5">
          <div
            style={{ height: `${productScaleHeight}px` }}
            className="flex items-end justify-center"
          >
            <img src={imgUrl} alt={product.name} className="h-full object-contain" />
          </div>
          <span className="text-[11px] font-bold text-foreground text-center line-clamp-2 max-w-[160px] break-keep">
            {product.name} ({(dims.heightMm / 10).toFixed(0)}cm)
          </span>
        </div>

        {/* 비교 대상물 */}
        <div className="flex flex-col items-center gap-1.5">
          <div
            style={{ height: `${refScaleHeight}px` }}
            className="w-12 bg-primary/20 border border-primary/40 rounded flex flex-col items-center justify-center p-1 text-primary transition-all duration-300"
          >
            <refObj.icon size={Math.min(24, Math.max(12, refScaleHeight / 4))} />
          </div>
          <span className="text-[11px] text-muted-foreground">
            {refObj.label.split(" ")[0]}
          </span>
        </div>
      </div>

      {/* 비교 대상물 선택 탭 */}
      <div className="flex gap-1">
        {(["water2l", "a4", "human"] as RefType[]).map((key) => {
          const item = REF_OBJECTS[key];
          const Icon = item.icon;
          return (
            <Button
              key={key}
              size="sm"
              variant={selectedRef === key ? "default" : "outline"}
              onClick={() => setSelectedRef(key)}
              className="flex-1 h-7 text-[11px] gap-1 px-1"
            >
              <Icon size={12} /> {item.label.split(" ")[0]}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
export default SizeCompareOverlay;
