import React from "react";
import { Globe, Send, RefreshCw } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useI18n, type TranslateFn } from "@/lib/i18n/useI18n";
import { toast } from "sonner";

const SKIP_REASON_KEY_MAP: Record<string, string> = {
  not_production: "admin.seo.status.notProduction",
  daily_limit: "admin.seo.status.dailyLimit",
  no_cache: "admin.seo.status.noCache",
  limit_unavailable: "admin.seo.status.limitUnavailable",
  retry_after: "admin.seo.status.retryAfter",
  deadline: "admin.seo.status.deadline",
  no_redis: "admin.seo.status.noRedis",
};

function formatResult(t: TranslateFn, status?: number | string, skipped?: string, ok?: boolean): string {
  if (skipped && SKIP_REASON_KEY_MAP[skipped]) return t(SKIP_REASON_KEY_MAP[skipped]);
  if (status === 202) return t("admin.seo.status.pending202");
  if (status === 200) return t("admin.seo.status.success");
  if (status === 429) return t("admin.seo.status.retryAfter429");
  if (status) return t("admin.seo.status.responseStatus", { status: String(status) });
  if (ok) return t("admin.seo.status.success");
  return t("admin.seo.status.noRecord");
}

function formatKstTime(isoString?: string): string {
  if (!isoString) return "-";
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "-";
    return d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
  } catch {
    return isoString;
  }
}

export function AdminSeoPanel() {
  const { t } = useI18n();
  const statusQuery = trpc.seoAdmin.status.useQuery();

  const pingMutation = trpc.seoAdmin.pingNow.useMutation({
    onSuccess: (res) => {
      if (res.ok) {
        toast.success(t("admin.seo.toastSuccess", { count: res.sent ?? 0 }));
      } else if (res.skipped) {
        toast.info(t("admin.seo.toastSkipped", { reason: formatResult(t, res.status, res.skipped, res.ok) }));
      } else {
        toast.error(t("admin.seo.toastFailed", { status: String(res.status ?? "unknown") }));
      }
      statusQuery.refetch();
    },
    onError: (err) => {
      toast.error(err.message || t("admin.seo.toastError"));
    },
  });

  const last = statusQuery.data?.last;
  const remainingManual = statusQuery.data?.remainingManual ?? 0;
  const isPending = pingMutation.isPending || statusQuery.isFetching;
  const isButtonDisabled = pingMutation.isPending || remainingManual <= 0;

  return (
    <section className="bg-card border border-border rounded-xl p-5 md:p-6 mb-6 shadow-sm">
      <div className="flex items-center gap-2 mb-2 border-b border-border pb-3">
        <Globe className="w-5 h-5 text-primary" />
        <h3 className="text-lg font-bold text-foreground">{t("admin.seo.title")}</h3>
      </div>

      <p className="text-sm text-muted-foreground mb-4">{t("admin.seo.description")}</p>

      <div className="bg-muted/50 border border-border rounded-lg p-4 mb-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
        <div>
          <span className="text-xs font-semibold text-muted-foreground block mb-0.5">{t("admin.seo.lastTime")}</span>
          <span className="font-medium text-foreground">{formatKstTime(last?.at)}</span>
        </div>
        <div>
          <span className="text-xs font-semibold text-muted-foreground block mb-0.5">{t("admin.seo.result")}</span>
          <span className="font-medium text-foreground">{formatResult(t, last?.status, last?.skipped, last?.ok)}</span>
        </div>
        <div>
          <span className="text-xs font-semibold text-muted-foreground block mb-0.5">{t("admin.seo.sentCount")}</span>
          <span className="font-medium text-foreground">
            {last?.sent !== undefined ? t("admin.seo.sentCountUnit", { count: last.sent }) : "-"}
          </span>
        </div>
        <div>
          <span className="text-xs font-semibold text-muted-foreground block mb-0.5">{t("admin.seo.remainingManual")}</span>
          <span className="font-semibold text-primary">
            {t("admin.seo.remainingManualRatio", { remaining: remainingManual, total: 3 })}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => pingMutation.mutate()}
          disabled={isButtonDisabled}
          className="px-4 py-2 text-sm font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
        >
          {pingMutation.isPending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          {t("admin.seo.btnNotifyNow")}
        </button>
        <button
          type="button"
          onClick={() => statusQuery.refetch()}
          disabled={isPending}
          className="px-3 py-2 text-sm rounded-lg border border-border bg-background hover:bg-muted text-foreground disabled:opacity-50 flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${statusQuery.isFetching ? "animate-spin" : ""}`} />
          {t("admin.seo.btnRefresh")}
        </button>
      </div>
    </section>
  );
}

