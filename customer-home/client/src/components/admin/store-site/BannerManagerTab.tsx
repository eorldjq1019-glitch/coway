import React, { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import type { StoreBanner, StoreBannerKind } from "@shared/storeTypes";
import { moveInOrder, type BannerFormData } from "@/lib/storeSiteAdminLogic";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";
import { ConfirmActionDialog } from "../ConfirmActionDialog";
import { BannerList } from "./BannerList";
import { BannerEditDialog } from "./BannerEditDialog";

const defaultBannerForm: BannerFormData = {
  kind: "hero",
  title: "",
  subtitle: "",
  imageUrl: "",
  mobileImageUrl: "",
  linkUrl: "/store",
  videoUrl: "",
  visible: true,
  startAt: "",
  endAt: "",
};

function toFormState(b?: StoreBanner | null): BannerFormData {
  if (!b) return { ...defaultBannerForm };
  return {
    id: b.id,
    kind: b.kind,
    title: b.title,
    subtitle: b.subtitle ?? "",
    imageUrl: b.imageUrl,
    mobileImageUrl: b.mobileImageUrl ?? "",
    linkUrl: b.linkUrl,
    videoUrl: b.videoUrl ?? "",
    visible: b.visible,
    startAt: b.startAt ? new Date(b.startAt).toISOString().slice(0, 16) : "",
    endAt: b.endAt ? new Date(b.endAt).toISOString().slice(0, 16) : "",
  };
}

export function BannerManagerTab() {
  const utils = trpc.useUtils();
  const bannerQuery = trpc.storeAdmin.bannerList.useQuery(undefined, { retry: false });
  const banners = bannerQuery.data ?? [];

  const [selectedKind, setSelectedKind] = useState<StoreBannerKind | "all">("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<BannerFormData>(defaultBannerForm);
  const [deleteTarget, setDeleteTarget] = useState<StoreBanner | null>(null);

  const upsertMutation = trpc.storeAdmin.bannerUpsert.useMutation({
    onSuccess: () => {
      toast.success(STORE_SITE_TEXT.savedSuccess);
      setDialogOpen(false);
      utils.storeAdmin.bannerList.invalidate();
    },
    onError: (err) => toast.error(err.message || STORE_SITE_TEXT.actionFailed),
  });

  const deleteMutation = trpc.storeAdmin.bannerDelete.useMutation({
    onSuccess: () => {
      toast.success(STORE_SITE_TEXT.deletedSuccess);
      setDeleteTarget(null);
      utils.storeAdmin.bannerList.invalidate();
    },
    onError: (err) => toast.error(err.message || STORE_SITE_TEXT.actionFailed),
  });

  const reorderMutation = trpc.storeAdmin.bannerReorder.useMutation({
    onSuccess: () => {
      toast.success(STORE_SITE_TEXT.reorderSuccess);
      utils.storeAdmin.bannerList.invalidate();
    },
    onError: (err) => toast.error(err.message || STORE_SITE_TEXT.actionFailed),
  });

  const handleOpenNew = () => {
    setForm({
      ...defaultBannerForm,
      kind: selectedKind === "all" ? "hero" : selectedKind,
    });
    setDialogOpen(true);
  };

  const handleEdit = (b: StoreBanner) => {
    setForm(toFormState(b));
    setDialogOpen(true);
  };

  const handleMove = (kind: StoreBannerKind, id: string, dir: "up" | "down") => {
    const kindBanners = banners.filter((b) => b.kind === kind);
    const curIds = kindBanners.map((b) => b.id);
    const nextIds = moveInOrder(curIds, id, dir);
    reorderMutation.mutate({ kind, orderedIds: nextIds });
  };

  const handleSave = () => {
    upsertMutation.mutate({
      id: form.id,
      kind: form.kind,
      title: form.title,
      subtitle: form.subtitle || undefined,
      imageUrl: form.imageUrl,
      mobileImageUrl: form.mobileImageUrl || undefined,
      linkUrl: form.linkUrl,
      videoUrl: form.videoUrl || undefined,
      visible: form.visible,
      startAt: form.startAt ? new Date(form.startAt).toISOString() : undefined,
      endAt: form.endAt ? new Date(form.endAt).toISOString() : undefined,
    });
  };

  const isSubmitting =
    upsertMutation.isPending || deleteMutation.isPending || reorderMutation.isPending;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-[var(--admin-text-muted)]">
          고객 사이트의 배너, 프로모션 및 혜택 카드를 관리합니다.
        </span>
        <Button
          type="button"
          size="sm"
          className="h-8 text-xs flex items-center gap-1"
          onClick={handleOpenNew}
          disabled={isSubmitting}
        >
          <Plus className="w-3.5 h-3.5" />
          {STORE_SITE_TEXT.bannerNew}
        </Button>
      </div>

      <BannerList
        banners={banners}
        selectedKind={selectedKind}
        onSelectKind={setSelectedKind}
        onEdit={handleEdit}
        onDelete={setDeleteTarget}
        onMove={handleMove}
        disabled={isSubmitting}
      />

      <BannerEditDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        form={form}
        onChange={setForm}
        onSave={handleSave}
        isSubmitting={isSubmitting}
      />

      <ConfirmActionDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={STORE_SITE_TEXT.deleteBannerConfirmTitle}
        description={STORE_SITE_TEXT.deleteBannerConfirmMsg}
        confirmLabel={STORE_SITE_TEXT.deleteBtn}
        cancelLabel={STORE_SITE_TEXT.cancelBtn}
        danger
        pending={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate({ id: deleteTarget.id });
        }}
      />
    </div>
  );
}
