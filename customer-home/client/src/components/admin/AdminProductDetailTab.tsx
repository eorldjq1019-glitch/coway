import { useState, useRef } from "react";
import { ArrowUp, ArrowDown, Trash2, Plus, Info, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { PRODUCT_FORM_TEXTS } from "@/lib/productFormTexts";
import { UPLOAD_MAX_BYTES } from "@shared/uploadLimits";
import { moveItem, clampDetailImages, MAX_DETAIL_IMAGES, MAX_SPEC_ROWS, SPEC_LABEL_MAX, SPEC_VALUE_MAX } from "./productDetailForm.logic";
import type { ProductFormData } from "./AdminProductFormTypes";

interface Props {
  productId: string;
  formData: ProductFormData;
  update: <K extends keyof ProductFormData>(key: K, value: ProductFormData[K]) => void;
}

export function AdminProductDetailTab({ productId, formData, update }: Props) {
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadMutation = trpc.adminAssets.upload.useMutation();

  const detailImages = formData.detailImages ?? [];
  const specsTable = formData.specsTable ?? [];

  const handleAddImageClick = () => {
    if (!productId?.trim()) { toast.error(PRODUCT_FORM_TEXTS.saveFirstNotice); return; }
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    const remainingSlots = MAX_DETAIL_IMAGES - detailImages.length;
    if (remainingSlots <= 0) { toast.error(PRODUCT_FORM_TEXTS.addImageMaxNotice); return; }

    const filesToUpload = files.slice(0, remainingSlots);
    setIsUploading(true);
    const newUrls: string[] = [];

    try {
      for (const file of filesToUpload) {
        if (!file.type.match(/^image\/(jpeg|png|webp)$/)) {
          toast.error(`${file.name}: ${PRODUCT_FORM_TEXTS.invalidFileType}`);
          continue;
        }
        if (file.size > UPLOAD_MAX_BYTES) {
          toast.error(`${file.name}: ${PRODUCT_FORM_TEXTS.fileTooLarge}`);
          continue;
        }

        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        const res = await uploadMutation.mutateAsync({
          assetType: "store",
          entityId: productId.trim().replace(/[^A-Za-z0-9._-]/g, "_"),
          fileName: file.name.replace(/[^A-Za-z0-9._-]/g, "_"),
          mimeType: file.type as "image/jpeg" | "image/png" | "image/webp",
          byteSize: file.size,
          base64,
          removeBackground: false,
        });

        const url = res.processed?.url ?? res.original?.url;
        if (url) newUrls.push(url);
      }

      if (newUrls.length > 0) {
        update("detailImages", clampDetailImages([...detailImages, ...newUrls]));
        toast.success(PRODUCT_FORM_TEXTS.uploadSuccess);
      }
    } catch {
      toast.error(PRODUCT_FORM_TEXTS.uploadFailed);
    } finally {
      setIsUploading(false);
    }
  };

  const updateSpecRow = (index: number, field: "label" | "value", val: string) => {
    update("specsTable", specsTable.map((row, i) => (i === index ? { ...row, [field]: val } : row)));
  };

  return (
    <div className="space-y-6" style={{ minWidth: 0 }}>
      <div style={{ background: "var(--admin-info-soft)", border: "1px solid var(--admin-info-border)", borderRadius: "8px", padding: "10px 14px", display: "flex", gap: "8px", alignItems: "flex-start" }}>
        <Info size={16} style={{ color: "var(--admin-info-text)", flexShrink: 0, marginTop: "2px" }} />
        <div style={{ fontSize: "12px", color: "var(--admin-text-main)", lineHeight: 1.5 }}>
          <div>{PRODUCT_FORM_TEXTS.detailNotice}</div>
          <div style={{ color: "var(--admin-text-muted)", fontSize: "11px", marginTop: "2px" }}>{PRODUCT_FORM_TEXTS.saveNotice}</div>
        </div>
      </div>

      <section className="form-section space-y-3" style={{ background: "var(--admin-card-bg)", border: "1px solid var(--admin-card-border)", borderRadius: "8px", padding: "14px" }}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
          <div className="flex items-center gap-2">
            <ImageIcon size={16} style={{ color: "var(--admin-text-main)" }} />
            <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--admin-text-main)" }}>{PRODUCT_FORM_TEXTS.detailImagesTitle}</span>
            <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>{PRODUCT_FORM_TEXTS.detailImagesCount(detailImages.length, MAX_DETAIL_IMAGES)}</span>
          </div>
          <div>
            <input ref={fileInputRef} type="file" multiple accept="image/jpeg,image/png,image/webp" style={{ display: "none" }} onChange={handleFileChange} />
            <Button type="button" size="sm" variant="outline" disabled={isUploading || detailImages.length >= MAX_DETAIL_IMAGES} onClick={handleAddImageClick}>
              <Plus size={13} /> {isUploading ? PRODUCT_FORM_TEXTS.uploadingImages : PRODUCT_FORM_TEXTS.addImageButton}
            </Button>
          </div>
        </div>

        {detailImages.length === 0 ? (
          <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", textAlign: "center", padding: "16px 0" }}>{PRODUCT_FORM_TEXTS.noImages}</p>
        ) : (
          <div className="space-y-2">
            {detailImages.map((url, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2 p-2 rounded" style={{ background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)" }}>
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span style={{ fontSize: "11px", color: "var(--admin-text-muted)", width: "20px", textAlign: "center" }}>{idx + 1}</span>
                  <img src={url} alt="" style={{ width: "48px", height: "48px", objectFit: "cover", borderRadius: "4px", border: "1px solid var(--admin-card-border)" }} />
                  <span style={{ fontSize: "11px", color: "var(--admin-text-main)", wordBreak: "break-all" }} className="truncate">{url}</span>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <Button type="button" size="sm" variant="ghost" disabled={idx === 0} onClick={() => update("detailImages", moveItem(detailImages, idx, "up"))}><ArrowUp size={13} /></Button>
                  <Button type="button" size="sm" variant="ghost" disabled={idx === detailImages.length - 1} onClick={() => update("detailImages", moveItem(detailImages, idx, "down"))}><ArrowDown size={13} /></Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => update("detailImages", detailImages.filter((_, i) => i !== idx))}><Trash2 size={13} style={{ color: "var(--admin-danger-text)" }} /></Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="form-section space-y-3" style={{ background: "var(--admin-card-bg)", border: "1px solid var(--admin-card-border)", borderRadius: "8px", padding: "14px" }}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
          <div className="flex items-center gap-2">
            <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--admin-text-main)" }}>{PRODUCT_FORM_TEXTS.specsTableTitle}</span>
            <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>{PRODUCT_FORM_TEXTS.specsTableCount(specsTable.length, MAX_SPEC_ROWS)}</span>
          </div>
          <Button type="button" size="sm" variant="outline" disabled={specsTable.length >= MAX_SPEC_ROWS} onClick={() => update("specsTable", [...specsTable, { label: "", value: "" }])}>
            <Plus size={13} /> {PRODUCT_FORM_TEXTS.addSpecRowButton}
          </Button>
        </div>

        {specsTable.length === 0 ? (
          <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", textAlign: "center", padding: "16px 0" }}>{PRODUCT_FORM_TEXTS.noSpecs}</p>
        ) : (
          <div className="space-y-2">
            {specsTable.map((row, idx) => (
              <div key={idx} className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2 rounded" style={{ background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)" }}>
                <span style={{ fontSize: "11px", color: "var(--admin-text-muted)", width: "20px", textAlign: "center" }}>{idx + 1}</span>
                <Input value={row.label} maxLength={SPEC_LABEL_MAX} placeholder={PRODUCT_FORM_TEXTS.specLabelPlaceholder} onChange={(e) => updateSpecRow(idx, "label", e.target.value)} style={{ flex: 1, minWidth: "120px" }} />
                <Input value={row.value} maxLength={SPEC_VALUE_MAX} placeholder={PRODUCT_FORM_TEXTS.specValuePlaceholder} onChange={(e) => updateSpecRow(idx, "value", e.target.value)} style={{ flex: 2, minWidth: "160px" }} />
                <div className="flex items-center gap-1 flex-shrink-0">
                  <Button type="button" size="sm" variant="ghost" disabled={idx === 0} onClick={() => update("specsTable", moveItem(specsTable, idx, "up"))}><ArrowUp size={13} /></Button>
                  <Button type="button" size="sm" variant="ghost" disabled={idx === specsTable.length - 1} onClick={() => update("specsTable", moveItem(specsTable, idx, "down"))}><ArrowDown size={13} /></Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => update("specsTable", specsTable.filter((_, i) => i !== idx))}><Trash2 size={13} style={{ color: "var(--admin-danger-text)" }} /></Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
