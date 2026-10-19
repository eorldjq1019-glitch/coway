import { useState, useRef, useEffect } from "react";
import { Upload, Image as ImageIcon, AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { matchSceneImageFile } from "@/lib/sceneImageMatcher"; import { LEGACY_SHOWROOM_TEXTS } from "@/lib/legacyShowroomTexts";
import type { Variant, SceneImages, HousingId } from "../../../../shared/pricing";

const HOUSINGS: { id: HousingId; label: string }[] = [
  { id: "studio", label: "원룸 (studio)" },
  { id: "tworoom", label: "투룸 (tworoom)" },
  { id: "apt84", label: "다가구/84㎡ (apt84)" },
];

interface Props {
  productId?: string; isEditing?: boolean; variants: Variant[]; sceneImages: SceneImages;
  category: string; onChange: (sceneImages: SceneImages) => void; onUploadingChange?: (uploading: boolean) => void;
}

export function AdminProductSceneImagesTab({ productId, variants, sceneImages, category, onChange, onUploadingChange }: Props) {
  const [unmatched, setUnmatched] = useState<{ name: string; url: string }[]>([]);
  const [selectedUnmatched, setSelectedUnmatched] = useState<{ name: string; url: string } | null>(null);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [previewMap, setPreviewMap] = useState<Record<string, string>>({});
  const sceneImagesRef = useRef(sceneImages);

  useEffect(() => { sceneImagesRef.current = sceneImages; }, [sceneImages]);
  useEffect(() => { onUploadingChange?.(uploadingCount > 0); }, [uploadingCount, onUploadingChange]);

  const uploadMutation = trpc.adminAssets.upload.useMutation();
  const defaultVariant = variants.find((v) => v.isDefault) || variants[0];

  const uploadFile = async (file: File): Promise<string | null> => {
    if (!productId?.trim()) { toast.error("Please save product first"); return null; }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { toast.error(`'${file.name}': Only JPG, PNG, WEBP supported.`); return null; }
    if (file.size > 8_000_000) { toast.error(`'${file.name}': 8MB or smaller files only.`); return null; }
    const base64 = await new Promise<string>((res, rej) => {
      const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] ?? ""); r.onerror = rej; r.readAsDataURL(file);
    });
    const ext = file.name.match(/\.[^.]+$/)?.[0] || ".png";
    const nameBase = file.name.replace(/\.[^.]+$/, "").replace(/[^\w.-]/g, "_").slice(0, 50) || "scene";
    const res = await uploadMutation.mutateAsync({
      assetType: "product", entityId: productId.trim().replace(/[^\w.-]/g, "_"),
      fileName: `${nameBase}_${Date.now().toString(36)}${ext}`, mimeType: file.type as any, byteSize: file.size, base64, removeBackground: false,
    });
    if (!res.original?.url) throw new Error("Server returned no URL");
    return res.original.url;
  };

  const handleCellUpload = async (variantId: string, housing: HousingId, file: File) => {
    const cellKey = `${variantId}:${housing}`;
    const blobPreview = URL.createObjectURL(file);
    setPreviewMap((p) => ({ ...p, [cellKey]: blobPreview }));
    setUploadingCount((c) => c + 1);
    try {
      const serverUrl = await uploadFile(file);
      if (serverUrl) {
        const cur = sceneImagesRef.current || {};
        const next: SceneImages = { ...cur, [variantId]: { ...(cur[variantId] || {}), [housing]: serverUrl } };
        sceneImagesRef.current = next; onChange(next);
        toast.success("씬 이미지가 업로드되었습니다.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      URL.revokeObjectURL(blobPreview);
      setPreviewMap((p) => { const n = { ...p }; delete n[cellKey]; return n; });
      setUploadingCount((c) => Math.max(0, c - 1));
    }
  };

  const handleBatchUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (!productId?.trim()) { toast.error("Please save product first"); e.target.value = ""; return; }
    const fileList = Array.from(files);
    e.target.value = "";
    setUploadingCount((c) => c + fileList.length);
    let matchedCount = 0;
    const newUnmatched: { name: string; url: string }[] = [];
    for (const file of fileList) {
      try {
        const match = matchSceneImageFile(file.name, variants);
        const serverUrl = await uploadFile(file);
        if (!serverUrl) continue;
        if (match) {
          const cur = sceneImagesRef.current || {};
          const next: SceneImages = { ...cur, [match.variantId]: { ...(cur[match.variantId] || {}), [match.housing]: serverUrl } };
          sceneImagesRef.current = next; onChange(next); matchedCount++;
        } else {
          newUnmatched.push({ name: file.name, url: serverUrl });
        }
      } catch (err) {
        toast.error(`${file.name}: ${err instanceof Error ? err.message : "Upload failed"}`);
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }
    if (newUnmatched.length > 0) setUnmatched((prev) => [...prev, ...newUnmatched]);
    toast.success(`${matchedCount} auto-matched (${newUnmatched.length} unassigned)`);
  };

  const handleCellClick = (variantId: string, housing: HousingId) => {
    if (!selectedUnmatched) return;
    const cur = sceneImagesRef.current || {};
    const next: SceneImages = { ...cur, [variantId]: { ...(cur[variantId] || {}), [housing]: selectedUnmatched.url } };
    sceneImagesRef.current = next; onChange(next);
    setUnmatched((prev) => prev.filter((u) => u.url !== selectedUnmatched.url));
    toast.success(`Assigned '${selectedUnmatched.name}'`);
    setSelectedUnmatched(null);
  };

  const getFallbackLabel = (variantId: string, housing: HousingId) => {
    if (sceneImages[variantId]?.[housing]) return null;
    if (defaultVariant && sceneImages[defaultVariant.id]?.[housing]) return `대체: 기본(${defaultVariant.colorName}) ${housing}`;
    return sceneImages[variantId]?.apt84 ? `대체: 다가구(apt84)` : `대체: ${category} 기본`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b pb-3">
        <div>
          <h3 className="text-base font-semibold text-foreground">{LEGACY_SHOWROOM_TEXTS.sceneMatrixTitle}</h3>
          <p className="text-xs text-muted-foreground">세로(색상) × 가로(원룸/투룸/다가구) 격자에 씬 사진을 등록합니다.</p>
        </div>
        <label className={`inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground text-xs font-medium rounded-md ${!productId || uploadMutation.isPending ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:bg-primary/90"}`} title={!productId ? "Save product first" : undefined}>
          <Upload className="w-3.5 h-3.5" /> 여러 장 일괄 업로드
          <input type="file" multiple accept="image/*" disabled={!productId || uploadMutation.isPending} className="hidden" onChange={handleBatchUpload} />
        </label>
      </div>

      {unmatched.length > 0 && (
        <div className="p-3 bg-[var(--admin-warning-soft)] border border-[var(--admin-warning-border)] rounded-md">
          <div className="text-xs font-semibold text-[var(--admin-warning-text)] flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5" /> {selectedUnmatched ? `[Selected: ${selectedUnmatched.name}] Click table cell below` : `Unassigned (${unmatched.length}) - click then select cell`}
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            {unmatched.map((item, idx) => (
              <div key={idx} onClick={() => setSelectedUnmatched(selectedUnmatched?.url === item.url ? null : item)}
                className={`flex items-center gap-1.5 border px-2 py-1 rounded text-xs cursor-pointer ${selectedUnmatched?.url === item.url ? "border-primary bg-primary/20 font-bold" : "bg-background hover:bg-muted"}`}>
                <span className="truncate max-w-[120px]">{item.name}</span>
                <button type="button" onClick={(e) => { e.stopPropagation(); if (selectedUnmatched?.url === item.url) setSelectedUnmatched(null); setUnmatched((prev) => prev.filter((_, i) => i !== idx)); }} className="text-muted-foreground hover:text-destructive text-[10px]">✕</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {variants.length === 0 ? (
        <div className="p-6 text-center border rounded-lg bg-muted/20 text-xs text-muted-foreground">먼저 [색상] 탭에서 색상을 1개 이상 등록해주세요.</div>
      ) : (
        <div className="overflow-x-auto border rounded-lg bg-card">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-muted/40 text-muted-foreground uppercase font-medium">
              <tr><th className="p-3 border-b">색상 / 규격</th>{HOUSINGS.map((h) => (<th key={h.id} className="p-3 border-b text-center">{h.label}</th>))}</tr>
            </thead>
            <tbody className="divide-y">
              {variants.map((v) => (
                <tr key={v.id} className="hover:bg-muted/10">
                  <td className="p-3 font-medium border-r bg-muted/5">
                    <div className="flex items-center gap-1.5"><span>{v.colorName}</span>{v.isDefault && <span className="text-[10px] text-primary font-bold">(대표)</span>}</div>
                  </td>
                  {HOUSINGS.map((h) => {
                    const cellKey = `${v.id}:${h.id}`;
                    const preview = previewMap[cellKey];
                    const currentImg = preview || sceneImages?.[v.id]?.[h.id];
                    return (
                      <td key={h.id} onClick={() => handleCellClick(v.id, h.id)} className={`p-3 text-center border-r last:border-r-0 ${selectedUnmatched ? "cursor-pointer bg-primary/5 hover:bg-primary/15" : ""}`}>
                        {currentImg ? (
                          <div className="relative group mx-auto w-24 h-16 border rounded overflow-hidden">
                            <img src={currentImg} alt="" className="w-full h-full object-cover" />
                            {preview ? (
                              <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white text-[10px] gap-1"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading...</div>
                            ) : (
                              <label className={`absolute inset-0 bg-black/50 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity text-[10px] ${uploadMutation.isPending ? "pointer-events-none" : ""}`}>
                                변경
                                <input type="file" accept="image/*" disabled={!productId || uploadMutation.isPending} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleCellUpload(v.id, h.id, f); }} />
                              </label>
                            )}
                          </div>
                        ) : (
                          <label className={`block p-2 border border-dashed rounded transition-colors ${!productId || uploadMutation.isPending ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:border-primary/50"}`}>
                            <ImageIcon className="w-4 h-4 mx-auto text-muted-foreground mb-1" />
                            <span className="text-[10px] text-muted-foreground block">{getFallbackLabel(v.id, h.id)}</span>
                            <input type="file" accept="image/*" disabled={!productId || uploadMutation.isPending} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleCellUpload(v.id, h.id, f); }} />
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
