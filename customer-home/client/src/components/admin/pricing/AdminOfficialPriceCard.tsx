// customer-home/client/src/components/admin/pricing/AdminOfficialPriceCard.tsx
import React, { useState } from "react";
import { RefreshCw, AlertCircle, CheckCircle2, Eye, Ban, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/useI18n";
import { ConfirmActionDialog } from "@/components/admin/ConfirmActionDialog";

export function AdminOfficialPriceCard() {
  const { t } = useI18n();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const pendingQuery = trpc.officialPriceAdmin.pending.useQuery();
  const applyMutation = (trpc.officialPriceAdmin as any).apply.useMutation();
  const dismissMutation = trpc.officialPriceAdmin.dismiss.useMutation();

  const data = pendingQuery.data;
  const items: any[] = data?.items || [];
  const errors: string[] = data?.fetchErrors || [];
  const cycleAt = data?.cycleAt ? new Date(data.cycleAt).toLocaleString() : "-";

  const applicable = items.filter((i) => i.kind === "changed" || i.kind === "new");
  const attention = items.filter((i) => i.kind !== "changed" && i.kind !== "new");

  const handlePreview = async () => {
    try {
      const res = await applyMutation.mutateAsync({ dryRun: true });
      toast.info(t("admin.officialPrice.previewToast", { count: res.count }));
    } catch (e: any) {
      toast.error(e?.message || "미리보기 실패");
    }
  };

  const handleApply = async () => {
    try {
      const res = await applyMutation.mutateAsync({ dryRun: false });
      const appliedCount = Object.values(res.results).filter((r: any) => r.status === "applied").length;
      toast.success(t("admin.officialPrice.applySuccess", { count: appliedCount }));
      setConfirmOpen(false);
      void pendingQuery.refetch();
    } catch (e: any) {
      toast.error(e?.message || "적용 실패");
    }
  };

  const handleDismiss = async (productId: string) => {
    try {
      await dismissMutation.mutateAsync({ productId });
      toast.success(t("admin.officialPrice.dismissSuccess"));
      void pendingQuery.refetch();
    } catch (e: any) {
      toast.error(e?.message || "무시 실패");
    }
  };

  const getKindLabel = (kind: string) => {
    switch (kind) {
      case "changed": return t("admin.officialPrice.kindChanged");
      case "new": return t("admin.officialPrice.kindNew");
      case "missing": return t("admin.officialPrice.kindMissing");
      case "unknown_care": return t("admin.officialPrice.kindUnknownCare");
      case "conflict": return t("admin.officialPrice.kindConflict");
      case "term_unsupported": return t("admin.officialPrice.kindTermUnsupported");
      default: return kind;
    }
  };

  return (
    <div className="p-4 bg-muted/40 rounded-lg border space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold flex items-center gap-1.5 text-foreground">
            <RefreshCw size={16} className="text-primary" />
            {t("admin.officialPrice.summary", { total: items.length })}
          </h4>
          <p className="text-xs text-muted-foreground mt-0.5">
            {t("admin.officialPrice.cycleAt")}: {cycleAt}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={handlePreview}
            disabled={applicable.length === 0 || applyMutation.isPending}
            className="gap-1.5 text-xs"
          >
            <Eye size={13} />
            {t("admin.officialPrice.btnPreview")}
          </Button>
          <Button
            size="sm"
            onClick={() => setConfirmOpen(true)}
            disabled={applicable.length === 0 || applyMutation.isPending}
            className="gap-1.5 text-xs"
          >
            <CheckCircle2 size={13} />
            {applyMutation.isPending ? t("admin.officialPrice.applying") : t("admin.officialPrice.btnApply")}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-xs">
        <div className="p-2.5 rounded bg-background border flex items-center gap-2">
          <CheckCircle2 size={15} className="text-emerald-500 shrink-0" />
          <span>{t("admin.officialPrice.statApplicable")}: <strong>{applicable.length}</strong></span>
        </div>
        <div className="p-2.5 rounded bg-background border flex items-center gap-2">
          <AlertCircle size={15} className="text-amber-500 shrink-0" />
          <span>{t("admin.officialPrice.statAttention")}: <strong>{attention.length}</strong></span>
        </div>
        <div className="p-2.5 rounded bg-background border flex items-center gap-2">
          <ShieldAlert size={15} className="text-rose-500 shrink-0" />
          <span>{t("admin.officialPrice.statErrors")}: <strong>{errors.length}</strong></span>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="p-4 bg-background rounded border text-center text-xs text-muted-foreground">
          {t("admin.officialPrice.empty")}
        </div>
      ) : (
        <div className="max-h-64 overflow-y-auto border rounded bg-background">
          <table className="w-full text-xs text-left">
            <thead className="bg-muted/50 sticky top-0 text-muted-foreground border-b">
              <tr>
                <th className="p-2 font-medium">{t("admin.officialPrice.thProduct")}</th>
                <th className="p-2 font-medium">{t("admin.officialPrice.thTerm")}</th>
                <th className="p-2 font-medium">{t("admin.officialPrice.thCare")}</th>
                <th className="p-2 font-medium">{t("admin.officialPrice.thPriceDiff")}</th>
                <th className="p-2 font-medium">{t("admin.officialPrice.thKind")}</th>
                <th className="p-2 font-medium text-right">{t("admin.officialPrice.thAction")}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {items.map((it, idx) => {
                const parts = String(it.key).split(":");
                const term = parts[1] ? `${parts[1]}개월` : "-";
                const care = parts[2] === "self" ? "자가" : parts[2] === "visit" ? "방문" : parts[2];
                const oursStr = it.ours != null ? `${Number(it.ours).toLocaleString()}원` : "-";
                const offStr = it.official != null ? `${Number(it.official).toLocaleString()}원` : "-";
                return (
                  <tr key={`${it.productId}-${it.key}-${idx}`} className="hover:bg-muted/20">
                    <td className="p-2 font-mono">{it.productId}</td>
                    <td className="p-2">{term}</td>
                    <td className="p-2">{care}</td>
                    <td className="p-2 font-mono">{oursStr} → <span className="font-semibold text-primary">{offStr}</span></td>
                    <td className="p-2"><span className="px-1.5 py-0.5 rounded text-[11px] bg-muted border">{getKindLabel(it.kind)}</span></td>
                    <td className="p-2 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDismiss(it.productId)}
                        disabled={dismissMutation.isPending}
                        className="h-6 px-1.5 text-[11px] text-muted-foreground hover:text-destructive"
                      >
                        <Ban size={12} className="mr-1" />
                        {t("admin.officialPrice.btnDismiss")}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmActionDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t("admin.officialPrice.confirmTitle")}
        description={t("admin.officialPrice.confirmDesc", { count: applicable.length })}
        confirmLabel={t("admin.officialPrice.confirmBtn")}
        cancelLabel={t("admin.officialPrice.cancelBtn")}
        pending={applyMutation.isPending}
        onConfirm={handleApply}
      />
    </div>
  );
}
