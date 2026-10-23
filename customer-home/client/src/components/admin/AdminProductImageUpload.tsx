import { useState } from "react";
import { UploadCloud, Sparkles, Image as ImageIcon } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { AdminProductImagePicker } from "./AdminProductImagePicker";
import { imageUrl } from "@/lib/productImageUrl";
import { UPLOAD_MAX_BYTES, UPLOAD_MAX_LABEL } from "@shared/uploadLimits";

interface Props {
  entityId: string;
  currentImage: string;
  onImageChange: (url: string) => void;
  category?: string;
}

export function AdminProductImageUpload({ entityId, currentImage, onImageChange, category }: Props) {
  const [removeBackground, setRemoveBackground] = useState(false);
  const uploadMutation = trpc.adminAssets.upload.useMutation();

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.match(/^image\/(jpeg|png|webp)$/)) {
      toast.error("JPG, PNG, WEBP 이미지만 업로드 가능합니다.");
      return;
    }
    if (file.size > UPLOAD_MAX_BYTES) {
      toast.error(`이미지 크기는 ${UPLOAD_MAX_LABEL} 이하여야 합니다.`);
      return;
    }

    const sanitizedId = (entityId.trim() || "temp-product").replace(/[^A-Za-z0-9._-]/g, "_");
    const sanitizedFileName = file.name.replace(/[^A-Za-z0-9._-]/g, "_");

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const res = await uploadMutation.mutateAsync({
        assetType: "product",
        entityId: sanitizedId,
        fileName: sanitizedFileName,
        mimeType: file.type as "image/jpeg" | "image/png" | "image/webp",
        byteSize: file.size,
        base64,
        removeBackground,
      });

      const finalUrl = res.processed?.url ?? res.original?.url;
      if (finalUrl) {
        onImageChange(finalUrl);
        toast.success(res.processed ? "AI 배경 제거 후 이미지가 업로드되었습니다." : "이미지가 업로드되었습니다.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "이미지 업로드에 실패했습니다.";
      toast.error(msg);
    } finally {
      event.target.value = "";
    }
  };

  const previewSrc = currentImage
    ? currentImage.startsWith("http") || currentImage.startsWith("/")
      ? currentImage
      : imageUrl(currentImage)
    : "";

  return (
    <div className="product-image-upload-wrapper">
      <div className="product-image-preview-box">
        {previewSrc ? (
          <img src={previewSrc} alt="제품 미리보기" className="product-image-preview-img" />
        ) : (
          <div className="product-image-placeholder">
            <ImageIcon size={28} />
            <span>이미지 없음</span>
          </div>
        )}
      </div>
      <div className="product-image-controls">
        <div className="flex flex-wrap gap-2 items-center">
          <label className="product-upload-btn">
            <UploadCloud size={16} />
            <span>{uploadMutation.isPending ? "업로드 중..." : "파일 업로드"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploadMutation.isPending}
              onChange={handleFileChange}
              style={{ display: "none" }}
            />
          </label>
          <AdminProductImagePicker
            category={category}
            currentImage={currentImage}
            onSelect={(key) => onImageChange(key)}
          />
        </div>
        <label className="product-ai-bg-toggle form-check">
          <input
            type="checkbox"
            checked={removeBackground}
            onChange={(e) => setRemoveBackground(e.target.checked)}
          />
          <Sparkles size={13} />
          <span>AI 배경 자동 제거 (투명 PNG)</span>
        </label>
        <small className="product-upload-hint">JPG, PNG, WEBP (최대 {UPLOAD_MAX_LABEL}) 또는 R2 라이브러리</small>
      </div>
    </div>
  );
}
