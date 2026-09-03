import { useEffect } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";

const SESSION_KEY = "duePubRanAt";
const TEN_MINUTES_MS = 10 * 60 * 1000;

export function useRunDuePublications() {
  const { t } = useI18n();
  const runMutation = trpc.adminOps.runDuePublications.useMutation({
    onSuccess: (result) => {
      if (result.processed && result.processed.length > 0) {
        toast.success(
          t("admin.scene.duePublished", { count: result.processed.length })
        );
      }
    },
    onError: (err) => {
      console.error("Failed to run due publications:", err);
    },
  });

  const expireMut = trpc.pricingRules.expirePromotions.useMutation();
  const applyScheduledMut = trpc.pricingRules.applyScheduled.useMutation();

  const runNow = async () => {
    try {
      const result = await runMutation.mutateAsync();
      await expireMut.mutateAsync().catch(() => {});
      await applyScheduledMut.mutateAsync().catch(() => {});
      sessionStorage.setItem(SESSION_KEY, String(Date.now()));
      if (result.processed && result.processed.length > 0) {
        toast.success(
          t("admin.scene.duePublished", { count: result.processed.length })
        );
      } else {
        toast.info(t("admin.scene.noDueToPublish", { defaultValue: "처리할 기한 지난 예약이 없습니다." }));
      }
      return result;
    } catch (err: any) {
      toast.error(err?.message || "예약 반영 중 오류가 발생했습니다.");
    }
  };

  useEffect(() => {
    const lastRan = sessionStorage.getItem(SESSION_KEY);
    const now = Date.now();
    if (lastRan && now - Number(lastRan) < TEN_MINUTES_MS) {
      return;
    }
    sessionStorage.setItem(SESSION_KEY, String(now));
    runMutation.mutate();
    expireMut.mutate();
    applyScheduledMut.mutate();
  }, []);

  return {
    isRunning: runMutation.isPending,
    runNow,
  };
}
