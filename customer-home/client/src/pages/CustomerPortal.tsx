import { useMemo, useState } from "react";
import { CalendarClock, CheckCircle2, ClipboardList, Clock3, MessageCircle, PackageCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useRoute } from "wouter";
import { useI18n } from "@/lib/i18n/useI18n";
import { CATEGORY_KEY } from "@/lib/i18n/categoryMapping";
import { SatisfactionCard } from "@/components/portal/SatisfactionCard";
import { PortalQuoteCard } from "@/components/portal/PortalQuoteCard";
import { PortalPenaltyCalculator } from "@/components/portal/PortalPenaltyCalculator";
import { PortalMessages } from "@/components/portal/PortalMessages";
import { RemoteInstallRequest } from "@/components/portal/RemoteInstallRequest";
import { HowItWorks } from "@/components/home/HowItWorks";
import { PortalHqStatus } from "@/components/portal/PortalHqStatus";
import { PortalIntakeForm } from "@/components/portal/PortalIntakeForm";
import { PortalReissueLinkSection } from "@/components/portal/PortalReissueLinkSection";
import { PortalCustomerActions } from "@/components/portal/PortalCustomerActions";
import { SiteFooter } from "@/components/home/SiteFooter";
import { useProductImageFallback } from "@/hooks/useProductImageFallback";
import { formatWon } from "@/lib/formatMoney";
import "./CustomerPortal.css";

const INTL_LOCALE_MAP: Record<string, string> = { ko: "ko-KR", en: "en-US", ms: "ms-MY", th: "th-TH", id: "id-ID", vi: "vi-VN", zh: "zh-CN", ja: "ja-JP" };

function getStageLabel(stage: string, t: (k: string) => string): string {
  const map: Record<string, string> = { new: t("portal.stage.new"), qualified: t("portal.stage.qualified"), consulting: t("portal.stage.consulting"), quote_sent: t("portal.stage.quote_sent"), installation_review: t("portal.stage.installation_review"), won: t("portal.stage.won"), lost: t("portal.stage.lost"), on_hold: t("portal.stage.on_hold") };
  return map[stage] ?? t("portal.stage.new");
}

function getChannelLabel(channel: string, t: (k: string) => string): string {
  if (channel === "kakao") return t("portal.channel.kakao");
  if (channel === "sms") return t("portal.channel.sms");
  if (channel === "email") return t("portal.channel.email");
  return t("portal.channel.phone");
}

export default function CustomerPortal() {
  const { t, lang } = useI18n();
  const { onError } = useProductImageFallback();
  const intlLocale = INTL_LOCALE_MAP[lang] ?? "ko-KR";
  const [match1, params1] = useRoute("/my-consultation/:token");
  const [match2, params2] = useRoute("/:lang/my-consultation/:token");
  const token = (match1 ? params1?.token : match2 ? params2?.token : "") ?? "";
  const input = useMemo(() => ({ token }), [token]);
  const request = trpc.consultations.portal.get.useQuery(input, { enabled: Boolean(token), retry: false, refetchInterval: 15_000, refetchIntervalInBackground: false });
  const productsQuery = trpc.products.published.useQuery(undefined, { staleTime: 30_000 });
  const [preferredAt, setPreferredAt] = useState("");
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const reschedule = trpc.consultations.portal.reschedule.useMutation({
    onSuccess: () => { setMessage(t("portal.rescheduleSuccess")); setErrorMessage(""); request.refetch(); },
    onError: (error) => { setErrorMessage(error.message || t("portal.rescheduleError")); setMessage(""); },
  });
  const cancelMutation = trpc.consultations.portal.requestCancel.useMutation({ onSuccess: () => request.refetch() });
  const deletionMutation = trpc.consultations.portal.requestDeletion.useMutation({ onSuccess: () => request.refetch() });

  if (request.isLoading) return <main className="customer-portal"><div className="portal-card">{t("portal.loading")}</div></main>;
  if (request.error || !request.data) {
    const errMsg = request.error?.message || "";
    const isNet = errMsg.includes("fetch") || errMsg.includes("Network");
    const isExp = errMsg.includes("portal.expired") || errMsg.includes("만료");
    const title = isNet ? t("portal.networkError") : isExp ? t("portal.expired") : t("portal.notFound");
    const desc = isNet ? t("portal.networkErrorDesc") : t("portal.errorDesc");
    return (
      <main className="customer-portal">
        <div className="portal-card portal-error">
          <strong>{title}</strong>
          <p>{desc}</p>
          <PortalReissueLinkSection />
        </div>
      </main>
    );
  }

  const item = request.data;
  const productIds = item?.planJson?.productIds || [];
  const selectedProducts = (productsQuery.data ?? []).filter((product) => productIds.includes(product.id));
  const preferredDate = item?.preferredAt ? new Date(item.preferredAt) : null;
  const preferredDateStr = preferredDate && !isNaN(preferredDate.getTime()) ? preferredDate.toLocaleString(intlLocale) : "-";
  const monthlyTotal = item?.planJson?.monthlyTotal;
  const monthlyTotalStr = typeof monthlyTotal === "number" ? formatWon(monthlyTotal) : "-";

  return (
    <main className="customer-portal">
      <meta name="robots" content="noindex" />
      <header className="portal-header">
        <span>{t("portal.subHeader")}</span>
        <b>{t("portal.headerTitle")}</b>
      </header>
      <section className="portal-card" data-pii="true">
        <div className="portal-welcome">
          <div>
            <span>{t("portal.welcomeName", { name: item?.name || "고객" })}</span>
            <h1>{t("portal.welcomeTitleLine1")}<br />{t("portal.welcomeTitleLine2")}</h1>
          </div>
          <PackageCheck size={30} />
        </div>
        <div className="portal-stage">
          <span>{getStageLabel(item?.leadStage || "new", t)}</span>
          <b>{t("portal.stageTitle")}</b>
          <i />
        </div>
        <div className="portal-grid">
          <article>
            <CalendarClock size={17} />
            <span>{t("portal.preferredTimeLabel")}</span>
            <b>{preferredDateStr}</b>
          </article>
          <article>
            <ClipboardList size={17} />
            <span>{t("portal.selectedPlanLabel")}</span>
            <b>{t("portal.selectedPlanVal", { count: productIds.length, total: monthlyTotalStr })}</b>
          </article>
          <article>
            <MessageCircle size={17} />
            <span>{t("portal.preferredChannelLabel")}</span>
            <b>{getChannelLabel(item?.preferredChannel || "kakao", t)}</b>
          </article>
        </div>
        {selectedProducts.length > 0 && (
          <div className="portal-product-list">
            <span className="portal-product-list-label">{t("portal.selectedProductsTitle")}</span>
            <div className="portal-product-grid">
              {selectedProducts.map((product) => (
                <div key={product.id} className="portal-product-card">
                  <img
                    src={product.image}
                    alt=""
                    loading="lazy"
                    onError={onError(product.category || product.id)}
                  />
                  <span>
                    <small>{t(`product.category.${CATEGORY_KEY[product.category] ?? product.category}`, { defaultValue: product.category })}</small>
                    <b>{product.name}</b>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="portal-reschedule">
          <div>
            <Clock3 size={17} />
            <span><b>{t("portal.rescheduleTitle")}</b><small>{t("portal.rescheduleDesc")}</small></span>
          </div>
          <input
            type="datetime-local"
            value={preferredAt}
            min={new Date(Date.now() + 60_000).toISOString().slice(0, 16)}
            onChange={(event) => setPreferredAt(event.target.value)}
            aria-label={t("a11y.portal.rescheduleTime")}
          />
          <Button disabled={!preferredAt || reschedule.isPending} onClick={() => reschedule.mutate({ token, preferredAt: new Date(preferredAt).toISOString() })}>
            {t("portal.rescheduleBtn")}
          </Button>
        </div>
        {message && <div className="portal-success"><CheckCircle2 size={15} /> {message}</div>}
        {errorMessage && <div className="portal-error-message"><X size={15} /> {errorMessage}</div>}

        <div style={{ marginTop: "16px" }}>
          <PortalQuoteCard consultationId={String(item.id)} portalToken={token} quote={item.quoteSnapshot} />
        </div>

        <div style={{ marginTop: "16px" }}>
          {item.quoteSnapshot ? (
            <PortalPenaltyCalculator
              termMonths={item.quoteSnapshot.term}
              monthlyFee={item.quoteSnapshot.monthlyFee}
              category={selectedProducts[0]?.category}
              quoteSnapshot={item.quoteSnapshot}
            />
          ) : (
            <div className="border rounded-xl p-4 bg-card text-center text-xs text-muted-foreground">
              {t("portal.quotePendingPenalty") || "견적 확정 후 계산할 수 있어요"}
            </div>
          )}
        </div>

        <div style={{ marginTop: "16px" }}><SatisfactionCard consultationId={String(item.id)} portalToken={token} /></div>
        <div style={{ marginTop: "16px" }}><PortalMessages consultationId={String(item.id)} portalToken={token} customerName={item.name} /></div>
        <div style={{ marginTop: "16px" }}><RemoteInstallRequest consultationId={String(item.id)} portalToken={token} /></div>
        <div style={{ marginTop: "16px" }}><PortalHqStatus leadStage={item.leadStage} /></div>
        <div style={{ marginTop: "16px" }}><PortalIntakeForm consultationId={String(item.id)} portalToken={token} /></div>
        <div style={{ marginTop: "16px" }}>
          <PortalCustomerActions
            token={token} status={item.status} deletionRequestedAt={(item as any).deletionRequestedAt}
            onCancel={(reason, reasonDetail) => cancelMutation.mutateAsync({ token, reason, reasonDetail })}
            onDeletion={(reason) => deletionMutation.mutateAsync({ token, reason })}
            isCancelPending={cancelMutation.isPending} isDeletionPending={deletionMutation.isPending}
          />
        </div>
        <div style={{ marginTop: "16px" }}><HowItWorks /></div>
      </section>
      <p className="portal-privacy">{t("portal.privacyNotice")}</p>
      <SiteFooter />
    </main>
  );
}
