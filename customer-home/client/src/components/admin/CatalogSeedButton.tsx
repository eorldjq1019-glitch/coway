import React, { useState } from "react";
import { Database, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/useI18n";

interface CatalogSeedButtonProps {
  onComplete?: () => void;
}

export function CatalogSeedButton({ onComplete }: CatalogSeedButtonProps) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState("");
  const utils = trpc.useUtils();

  const seedMutation = trpc.products.seedManifest.useMutation({
    onSuccess: (res) => {
      toast.success(
        t("admin.catalog.seedSuccess", {
          newCount: res.newCount,
          updatedCount: res.updatedCount,
          skippedCount: res.skippedCount,
        })
      );
      utils.products.adminList.invalidate();
      utils.products.published.invalidate();
      onComplete?.();
      setIsOpen(false);
      setReason("");
    },
    onError: (err) => {
      toast.error(err.message || t("admin.catalog.seedError"));
    },
  });

  const handleOpen = () => {
    setReason("R2 Catalog Sync");
    setIsOpen(true);
  };

  const handleConfirm = () => {
    if (!reason.trim()) {
      toast.error(t("admin.catalog.reasonRequired"));
      return;
    }
    seedMutation.mutate({ reason: reason.trim(), apply: true });
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={handleOpen}
        disabled={seedMutation.isPending}
        className="gap-1.5"
      >
        {seedMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Database size={14} />}
        <span>{t("admin.catalog.seedButton")}</span>
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="admin-dialog max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Database size={18} className="text-primary" />
              <span>{t("admin.catalog.seedTitle")}</span>
            </DialogTitle>
            <DialogDescription>
              {t("admin.catalog.seedDesc")}
            </DialogDescription>
          </DialogHeader>

          <div className="py-3">
            <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
              {t("admin.catalog.reasonLabel")}
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("admin.catalog.reasonPlaceholder")}
              className="w-full text-xs p-2.5 rounded-md border border-input bg-background focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <DialogFooter className="gap-2">
            <Button variant="ghost" size="sm" onClick={() => setIsOpen(false)} disabled={seedMutation.isPending}>
              {t("admin.catalog.cancel")}
            </Button>
            <Button size="sm" onClick={handleConfirm} disabled={seedMutation.isPending || !reason.trim()}>
              {seedMutation.isPending && <Loader2 size={14} className="animate-spin mr-1.5" />}
              {t("admin.catalog.execute")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default CatalogSeedButton;
