import React, { useState, useMemo } from "react";
import { Images, Search, X, Check } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import rawManifest from "../../../../shared/productImageManifest.json";
import { imageUrl } from "@/lib/productImageUrl";

interface ManifestItem {
  name: string;
  subtype: string | null;
  modelCodes: string[];
  images: Array<{ modelCode: string; colorName: string; full: string; thumb: string }>;
}

interface AdminProductImagePickerProps {
  onSelect: (imageKey: string) => void;
  currentImage?: string;
  category?: string;
  trigger?: React.ReactNode;
}

const manifest = rawManifest as any;
const CATEGORIES: Record<string, string> = {
  purifier: "정수기", air: "공기청정기", bidet: "비데", softener: "연수기",
  mattress: "매트리스", style: "의류청정기", induction: "전기레인지", massage: "안마의자",
  humidifier: "가습기", dehumidifier: "제습기", aircon: "에어컨", "food-waste": "음식물처리기",
  onebody: "일체형_원바디", "massage-bed": "안마베드_의료기기", "bed-frame": "침대 프레임",
};

export function AdminProductImagePicker({
  onSelect,
  currentImage,
  category = "purifier",
  trigger,
}: AdminProductImagePickerProps) {
  const [open, setOpen] = useState(false);
  const [activeCat, setActiveCat] = useState(category in CATEGORIES ? category : "purifier");
  const [search, setSearch] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(currentImage || null);

  const productList: ManifestItem[] = useMemo(() => {
    return (manifest.categories?.[activeCat]?.products || []) as ManifestItem[];
  }, [activeCat]);

  const filteredProducts = useMemo(() => {
    if (!search.trim()) return productList;
    const q = search.trim().toLowerCase();
    return productList.filter((p) =>
      p.name.toLowerCase().includes(q) ||
      p.modelCodes.some((m) => m.toLowerCase().includes(q)) ||
      p.images.some((img) => img.colorName.toLowerCase().includes(q))
    );
  }, [productList, search]);

  const handleConfirm = () => {
    if (selectedKey) {
      onSelect(selectedKey);
      setOpen(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button type="button" variant="outline" size="sm" className="gap-1.5 text-xs">
            <Images size={14} />
            <span>이미지 라이브러리에서 선택</span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="admin-dialog max-w-2xl max-h-[85vh] flex flex-col p-5">
        <DialogHeader className="pb-2 border-b">
          <DialogTitle className="text-base font-bold flex items-center gap-2">
            <Images className="w-4 h-4 text-primary" />
            <span>제품 이미지 라이브러리 탐색 (R2 매니페스트)</span>
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col sm:flex-row gap-2 py-3 border-b">
          <select
            value={activeCat}
            onChange={(e) => setActiveCat(e.target.value)}
            className="text-xs border rounded-md px-2.5 py-1.5 bg-background font-medium focus:outline-none focus:ring-1 focus:ring-primary"
          >
            {Object.entries(CATEGORIES).map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="제품명, 모델코드, 색상명 검색..."
              className="text-xs pl-8 h-8"
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} className="absolute right-2.5 top-2 text-muted-foreground">
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-3 space-y-4 pr-1 min-h-[280px] max-h-[480px]">
          {filteredProducts.length === 0 ? (
            <div className="text-center py-12 text-xs text-muted-foreground">검색 조건에 일치하는 제품 이미지가 없습니다.</div>
          ) : (
            filteredProducts.map((prod, pIdx) => (
              <div key={pIdx} className="border rounded-lg p-3 bg-card/60 space-y-2">
                <div className="flex items-baseline justify-between border-b pb-1.5">
                  <span className="text-xs font-bold text-foreground">{prod.name}</span>
                  <span className="text-[11px] text-muted-foreground">{prod.modelCodes.join(", ") || "모델코드 없음"}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {prod.images.map((img, iIdx) => {
                    const isSelected = selectedKey === img.full;
                    return (
                      <button
                        key={iIdx}
                        type="button"
                        onClick={() => setSelectedKey(img.full)}
                        className={`relative flex flex-col items-center p-2 rounded-md border text-center transition-all ${
                          isSelected ? "border-primary bg-primary/10 shadow-sm" : "border-border hover:border-primary/40 bg-background"
                        }`}
                      >
                        <div className="w-16 h-16 flex items-center justify-center overflow-hidden rounded mb-1.5 bg-muted/20">
                          <img src={imageUrl(img.thumb)} alt={`${prod.name} ${img.colorName}`} width={64} height={64} loading="lazy" style={{ aspectRatio: "1/1", objectFit: "contain" }} />
                        </div>
                        <span className="text-[11px] font-medium text-foreground truncate max-w-full">{img.colorName}</span>
                        <span className="text-[11px] text-muted-foreground truncate max-w-full">{img.modelCode}</span>
                        {isSelected && (
                          <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                            <Check size={10} strokeWidth={3} />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between pt-3 border-t">
          <div className="text-xs text-muted-foreground truncate max-w-[280px]">
            {selectedKey ? `선택: ${selectedKey.split("/").pop()}` : "선택된 이미지 없음"}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)} className="text-xs">취소</Button>
            <Button type="button" size="sm" disabled={!selectedKey} onClick={handleConfirm} className="text-xs font-bold">선택 적용</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
