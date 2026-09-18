import React, { useState, useRef, useEffect } from "react";
import { Camera, Download, Undo2, X, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  isDimensionsValid,
  calculateProductPixelSize,
  PlacedProductItem,
  RoomPlacerHistory,
} from "@/lib/roomPlacer";
import { track } from "@/lib/track";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onClose: () => void;
  product: any;
  selectedVariant?: any;
}

export function MyRoomPlacer({ open, onClose, product, selectedVariant }: Props) {
  const [bgImage, setBgImage] = useState<string | null>(null);
  const [items, setItems] = useState<PlacedProductItem[]>([]);
  const [history] = useState(() => new RoomPlacerHistory([]));
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const referenceOnly = !product || !isDimensionsValid(product.dimensions);

  useEffect(() => {
    if (open) {
      track("step", "placer_open");
      setBgImage(null);
      setItems([]);
      history.clear();
    }
  }, [open, history]);

  if (!open) return null;

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setBgImage(dataUrl);
      const img = new Image();
      img.onload = () => {
        const dims = calculateProductPixelSize(product.dimensions, img.width, null);
        const newItem: PlacedProductItem = {
          id: `item-${Date.now()}`,
          productId: product.id,
          name: product.name,
          imageUrl: selectedVariant?.productImage || product.image || "/products/coway_purifier.png",
          x: Math.round(img.width * 0.35),
          y: Math.round(img.height * 0.4),
          width: dims.width,
          height: dims.height,
          rotation: 0,
          referenceOnly: dims.referenceOnly,
        };
        const next = [newItem];
        setItems(next);
        history.push(next);
        track("step", "placer_place", { productId: product.id });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleUndo = () => {
    const prev = history.undo();
    if (prev) {
      setItems(prev);
      toast.success("이전 배치 상태로 되돌렸습니다.");
    }
  };

  const handleExportPng = () => {
    if (!bgImage || items.length === 0) return;
    track("step", "placer_export");
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const baseImg = new Image();
    baseImg.onload = () => {
      canvas.width = baseImg.width;
      canvas.height = baseImg.height;
      ctx.drawImage(baseImg, 0, 0);
      for (const item of items) {
        const pImg = new Image();
        pImg.onload = () => {
          ctx.drawImage(pImg, item.x, item.y, item.width, item.height);
          ctx.globalAlpha = 0.6;
          ctx.fillStyle = "black";
          ctx.fillRect(0, canvas.height - 40, canvas.width, 40);
          ctx.globalAlpha = 1.0;
          ctx.font = "bold 14px sans-serif";
          ctx.fillStyle = "white";
          const watermark = referenceOnly
            ? "코웨이 홈투어 · 참고용(비율 미확인)"
            : "코웨이 홈투어 · 실제 비율";
          ctx.fillText(watermark, 20, canvas.height - 15);
          const a = document.createElement("a");
          a.download = `coway_room_${product.id}_${Date.now()}.png`;
          a.href = canvas.toDataURL("image/png");
          a.click();
          toast.success("사진에 놓아보기 이미지를 저장했습니다.");
        };
        pImg.src = item.imageUrl;
      }
    };
    baseImg.src = bgImage;
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden flex flex-col max-h-[95vh] rounded-2xl">
        <DialogTitle className="sr-only">우리 집 사진에 놓아보기</DialogTitle>
        <DialogDescription className="sr-only">코웨이 제품이 실제 배치된 모습을 즉시 시뮬레이션할 수 있습니다.</DialogDescription>
        <div className="p-3.5 border-b flex items-center justify-between bg-card text-xs">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-primary" />
            <span className="font-bold text-sm text-foreground">우리 집 사진에 놓아보기</span>
            {referenceOnly && (
              <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 font-medium">
                참고용 (비율 미확인)
              </span>
            )}
          </div>
          <button onClick={onClose} aria-label="닫기" className="p-1 rounded-full text-muted-foreground hover:bg-muted"><X size={16} /></button>
        </div>

        <div className="bg-muted border-b border-border px-3 py-1.5 flex items-center gap-1.5 text-[11px] text-foreground">
          <ShieldCheck size={13} className="shrink-0 text-muted-foreground" />
          <span>본 사진은 서버로 전송되거나 저장되지 않으며, 화면을 닫으면 즉시 완전 폐기됩니다.</span>
        </div>

        <div ref={containerRef} className="flex-1 bg-muted/20 min-h-[350px] relative overflow-hidden flex items-center justify-center p-2">
          {!bgImage ? (
            <div className="text-center space-y-3 p-6">
              <Camera className="w-12 h-12 text-muted-foreground/40 mx-auto" />
              <div className="space-y-1">
                <p className="text-xs font-bold text-foreground">우리 집 방이나 주방 사진을 촬영 또는 선택하세요</p>
                <p className="text-[11px] text-muted-foreground">코웨이 제품이 실제 배치된 모습을 즉시 시뮬레이션할 수 있습니다.</p>
              </div>
              <Button onClick={() => fileInputRef.current?.click()} className="text-xs h-8 gap-1.5 font-bold">
                <Camera size={13} /> 사진 촬영 / 업로드
              </Button>
              <input ref={fileInputRef} type="file" accept="image/*" capture="environment" onChange={handleImageUpload} className="hidden" />
            </div>
          ) : (
            <div className="relative max-h-full max-w-full overflow-hidden border rounded-lg shadow-inner">
              <img src={bgImage} alt="우리 집" className="max-h-[500px] w-auto object-contain block" />
              {items.map((it) => (
                <div key={it.id} style={{ position: "absolute", left: `${it.x}px`, top: `${it.y}px`, width: `${it.width}px`, height: `${it.height}px` }} className="cursor-move border-2 border-primary/60 rounded p-1 hover:border-primary bg-black/10">
                  <img src={it.imageUrl} alt={it.name} className="w-full h-full object-contain pointer-events-none" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-3 border-t bg-card flex items-center justify-between gap-2 text-xs">
          <div>{bgImage && (<Button size="sm" variant="outline" onClick={handleUndo} className="h-8 text-xs gap-1"><Undo2 size={13} /> 되돌리기</Button>)}</div>
          {bgImage && (<Button size="sm" onClick={handleExportPng} className="h-8 text-xs font-bold gap-1.5"><Download size={13} /> 완성 사진 저장 (PNG)</Button>)}
        </div>
      </DialogContent>
    </Dialog>
  );
}
export default MyRoomPlacer;
