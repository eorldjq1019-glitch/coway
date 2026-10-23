import React, { useState } from "react";
import { toast } from "sonner";
import { Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";
import { UPLOAD_MAX_BYTES, UPLOAD_MAX_LABEL } from "@shared/uploadLimits";

interface BannerImageUploaderProps {
  imageUrl: string;
  onImageChange: (url: string) => void;
  entityId: string;
  disabled?: boolean;
}

export function BannerImageUploader({
  imageUrl,
  onImageChange,
  entityId,
  disabled = false,
}: BannerImageUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const uploadMutation = trpc.adminAssets.upload.useMutation();

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.match(/^image\/(jpeg|png|webp)$/)) {
      toast.error("JPG, PNG, WEBP 파일만 가능합니다.");
      return;
    }
    if (file.size > UPLOAD_MAX_BYTES) {
      toast.error(`이미지 크기는 ${UPLOAD_MAX_LABEL} 이하여야 합니다.`);
      return;
    }

    setUploading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const sanitizedEntityId = (entityId || `banner_${Date.now()}`).replace(/[^A-Za-z0-9._-]/g, "_");
      const sanitizedFileName = file.name.replace(/[^A-Za-z0-9._-]/g, "_");

      const res = await uploadMutation.mutateAsync({
        assetType: "store",
        entityId: sanitizedEntityId,
        fileName: sanitizedFileName,
        mimeType: file.type as "image/jpeg" | "image/png" | "image/webp",
        byteSize: file.size,
        base64,
      });

      const url = res.processed?.url ?? res.original?.url;
      if (url) {
        onImageChange(url);
        toast.success(STORE_SITE_TEXT.uploadSuccess);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : STORE_SITE_TEXT.actionFailed;
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <label className="font-semibold text-[var(--admin-text-main)]">
        {STORE_SITE_TEXT.bannerImageUrl} *
      </label>
      <div className="flex gap-2">
        <Input
          value={imageUrl}
          onChange={(e) => onImageChange(e.target.value)}
          placeholder="https://... 또는 /assets/..."
          className="h-8 text-xs"
          disabled={disabled}
        />
        <label className="shrink-0 flex items-center justify-center px-2 py-1 border rounded cursor-pointer hover:bg-muted text-xs border-[var(--admin-card-border)]">
          <Upload className="w-3.5 h-3.5 mr-1" />
          {uploading ? STORE_SITE_TEXT.uploading : "파일"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleFileUpload}
            disabled={uploading || disabled}
          />
        </label>
      </div>
    </div>
  );
}
