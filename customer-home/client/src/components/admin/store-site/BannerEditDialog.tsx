import React from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BANNER_KINDS, type StoreBannerKind } from "@shared/storeTypes";
import { bannerKindLabel, validateBannerForm, type BannerFormData } from "@/lib/storeSiteAdminLogic";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";
import { BannerImageUploader } from "./BannerImageUploader";

interface BannerEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: BannerFormData;
  onChange: (f: BannerFormData) => void;
  onSave: () => void;
  isSubmitting: boolean;
}

export function BannerEditDialog({
  open,
  onOpenChange,
  form,
  onChange,
  onSave,
  isSubmitting,
}: BannerEditDialogProps) {
  const handleFormSubmit = () => {
    const check = validateBannerForm(form);
    if (!check.valid) {
      const firstErr = Object.values(check.errors)[0];
      toast.error(firstErr);
      return;
    }
    onSave();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="admin-dialog max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-sm font-semibold">
            {form.id ? "배너 수정" : STORE_SITE_TEXT.bannerNew}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-3 py-2 text-xs">
          <div className="flex flex-col gap-1">
            <label className="font-semibold text-[var(--admin-text-main)]">배너 구분 *</label>
            <select
              value={form.kind}
              onChange={(e) => onChange({ ...form, kind: e.target.value as StoreBannerKind })}
              className="h-8 px-2 border rounded bg-transparent border-[var(--admin-card-border)] text-[var(--admin-text-main)]"
              disabled={isSubmitting}
            >
              {BANNER_KINDS.map((k) => (
                <option key={k} value={k}>
                  {bannerKindLabel(k)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="font-semibold text-[var(--admin-text-main)]">{STORE_SITE_TEXT.bannerTitle} *</label>
            <Input
              value={form.title}
              onChange={(e) => onChange({ ...form, title: e.target.value })}
              placeholder={STORE_SITE_TEXT.bannerTitle}
              className="h-8 text-xs"
              disabled={isSubmitting}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="font-semibold text-[var(--admin-text-main)]">{STORE_SITE_TEXT.bannerSubtitle}</label>
            <Input
              value={form.subtitle}
              onChange={(e) => onChange({ ...form, subtitle: e.target.value })}
              placeholder={STORE_SITE_TEXT.bannerSubtitle}
              className="h-8 text-xs"
              disabled={isSubmitting}
            />
          </div>

          <BannerImageUploader
            imageUrl={form.imageUrl}
            onImageChange={(url) => onChange({ ...form, imageUrl: url })}
            entityId={form.id || `banner_${Date.now()}`}
            disabled={isSubmitting}
          />

          <div className="flex flex-col gap-1">
            <label className="font-semibold text-[var(--admin-text-main)]">{STORE_SITE_TEXT.bannerMobileImageUrl}</label>
            <Input
              value={form.mobileImageUrl}
              onChange={(e) => onChange({ ...form, mobileImageUrl: e.target.value })}
              placeholder="https://... 또는 /assets/... (선택)"
              className="h-8 text-xs"
              disabled={isSubmitting}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="font-semibold text-[var(--admin-text-main)]">{STORE_SITE_TEXT.bannerLinkUrl} *</label>
            <Input
              value={form.linkUrl}
              onChange={(e) => onChange({ ...form, linkUrl: e.target.value })}
              placeholder="/store/category/... 또는 https://..."
              className="h-8 text-xs font-mono"
              disabled={isSubmitting}
            />
          </div>

          {form.kind === "video" && (
            <div className="flex flex-col gap-1">
              <label className="font-semibold text-[var(--admin-text-main)]">{STORE_SITE_TEXT.bannerVideoUrl} *</label>
              <Input
                value={form.videoUrl}
                onChange={(e) => onChange({ ...form, videoUrl: e.target.value })}
                placeholder="https://www.youtube.com/... 또는 https://youtu.be/..."
                className="h-8 text-xs"
                disabled={isSubmitting}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <label className="font-semibold text-[var(--admin-text-main)]">{STORE_SITE_TEXT.bannerStartAt}</label>
              <Input
                type="datetime-local"
                value={form.startAt}
                onChange={(e) => onChange({ ...form, startAt: e.target.value })}
                className="h-8 text-xs"
                disabled={isSubmitting}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="font-semibold text-[var(--admin-text-main)]">{STORE_SITE_TEXT.bannerEndAt}</label>
              <Input
                type="datetime-local"
                value={form.endAt}
                onChange={(e) => onChange({ ...form, endAt: e.target.value })}
                className="h-8 text-xs"
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <label className="text-xs flex items-center gap-2 cursor-pointer text-[var(--admin-text-main)]">
              <input
                type="checkbox"
                checked={form.visible}
                onChange={(e) => onChange({ ...form, visible: e.target.checked })}
                disabled={isSubmitting}
              />
              {STORE_SITE_TEXT.visible}
            </label>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            {STORE_SITE_TEXT.cancelBtn}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleFormSubmit}
            disabled={isSubmitting}
          >
            {STORE_SITE_TEXT.saveBtn}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
