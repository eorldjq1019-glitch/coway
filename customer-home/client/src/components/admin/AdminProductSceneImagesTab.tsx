import { useState } from "react";
import { Upload, Image as ImageIcon, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { matchSceneImageFile } from "@/lib/sceneImageMatcher";
import type { Variant, SceneImages, HousingId } from "../../../../shared/pricing";

const HOUSINGS: { id: HousingId; label: string }[] = [
  { id: "studio", label: "원룸 (studio)" },
  { id: "tworoom", label: "투룸 (tworoom)" },
  { id: "apt84", label: "다가구/84㎡ (apt84)" },
];

interface Props {
  variants: Variant[];
  sceneImages: SceneImages;
  category: string;
  onChange: (sceneImages: SceneImages) => void;
}

export function AdminProductSceneImagesTab({ variants, sceneImages, category, onChange }: Props) {
  const [unmatched, setUnmatched] = useState<{ name: string; url: string }[]>([]);

  const defaultVariant = variants.find((v) => v.isDefault) || variants[0];

  const getFallbackLabel = (variantId: string, housing: HousingId) => {
    if (sceneImages[variantId]?.[housing]) return null;
    if (defaultVariant && sceneImages[defaultVariant.id]?.[housing]) {
      return `대체: 기본색상(${defaultVariant.colorName}) ${housing}`;
    }
    if (sceneImages[variantId]?.apt84) {
      return `대체: 같은색상 다가구(apt84)`;
    }
    return `대체: 하드코딩 ${category} 기본`;
  };

  const handleBatchUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const next: SceneImages = JSON.parse(JSON.stringify(sceneImages || {}));
    const newUnmatched: { name: string; url: string }[] = [];
    let matchCount = 0;

    for (const file of Array.from(files)) {
      const match = matchSceneImageFile(file.name, variants);
      const url = URL.createObjectURL(file); // preview or uploaded url

      if (match) {
        if (!next[match.variantId]) next[match.variantId] = {};
        next[match.variantId][match.housing] = url;
        matchCount++;
      } else {
        newUnmatched.push({ name: file.name, url });
      }
    }

    onChange(next);
    setUnmatched((prev) => [...prev, ...newUnmatched]);
    toast.success(`${matchCount}개 씬 이미지 자동 배치 완료 (${newUnmatched.length}개 미배치)`);
    e.target.value = "";
  };

  const assignCell = (variantId: string, housing: HousingId, url: string) => {
    const next: SceneImages = JSON.parse(JSON.stringify(sceneImages || {}));
    if (!next[variantId]) next[variantId] = {};
    next[variantId][housing] = url;
    onChange(next);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b pb-3">
        <div>
          <h3 className="text-base font-semibold text-foreground">쇼룸 3종 씬 이미지 매트릭스</h3>
          <p className="text-xs text-muted-foreground">
            세로(색상) × 가로(원룸/투룸/다가구) 격자에 씬 사진을 등록합니다. 파일명 규칙에 따라 드롭 시 자동 매칭됩니다.
          </p>
        </div>
        <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground text-xs font-medium rounded-md hover:bg-primary/90">
          <Upload className="w-3.5 h-3.5" /> 여러 장 일괄 업로드
          <input type="file" multiple accept="image/*" className="hidden" onChange={handleBatchUpload} />
        </label>
      </div>

      {unmatched.length > 0 && (
        <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-md">
          <div className="text-xs font-semibold text-amber-700 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5" /> 미배치 이미지 ({unmatched.length}개) - 클릭하여 원하는 셀에 할당
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            {unmatched.map((item, idx) => (
              <div key={idx} className="flex items-center gap-1.5 bg-background border px-2 py-1 rounded text-xs">
                <span className="truncate max-w-[120px]">{item.name}</span>
                <button
                  onClick={() => setUnmatched((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-muted-foreground hover:text-destructive text-[10px]"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {variants.length === 0 ? (
        <div className="p-6 text-center border rounded-lg bg-muted/20 text-xs text-muted-foreground">
          먼저 [색상] 탭에서 색상을 1개 이상 등록해주세요.
        </div>
      ) : (
        <div className="overflow-x-auto border rounded-lg bg-card">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-muted/40 text-muted-foreground uppercase font-medium">
              <tr>
                <th className="p-3 border-b">색상 / 규격</th>
                {HOUSINGS.map((h) => (
                  <th key={h.id} className="p-3 border-b text-center">
                    {h.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {variants.map((v) => (
                <tr key={v.id} className="hover:bg-muted/10">
                  <td className="p-3 font-medium border-r bg-muted/5">
                    <div className="flex items-center gap-1.5">
                      <span>{v.colorName}</span>
                      {v.isDefault && <span className="text-[10px] text-primary font-bold">(대표)</span>}
                    </div>
                  </td>
                  {HOUSINGS.map((h) => {
                    const currentImg = sceneImages?.[v.id]?.[h.id];
                    const fallback = getFallbackLabel(v.id, h.id);
                    return (
                      <td key={h.id} className="p-3 text-center border-r last:border-r-0">
                        {currentImg ? (
                          <div className="relative group mx-auto w-24 h-16 border rounded overflow-hidden">
                            <img src={currentImg} alt="" className="w-full h-full object-cover" />
                            <label className="absolute inset-0 bg-black/50 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity text-[10px]">
                              변경
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) assignCell(v.id, h.id, URL.createObjectURL(f));
                                }}
                              />
                            </label>
                          </div>
                        ) : (
                          <label className="cursor-pointer block p-2 border border-dashed rounded hover:border-primary/50 transition-colors">
                            <ImageIcon className="w-4 h-4 mx-auto text-muted-foreground mb-1" />
                            <span className="text-[10px] text-muted-foreground block">{fallback}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) assignCell(v.id, h.id, URL.createObjectURL(f));
                              }}
                            />
                          </label>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
