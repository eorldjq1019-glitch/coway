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
import { SiteFooter } from "@/components/home/SiteFooter";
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
  const intlLocale = INTL_LOCALE_MAP[lang] ?? "ko-KR";
  const [match1, params1] = useRoute("/my-consultation/:token");
  const [match2, params2] = useRoute("/:lang/my-consultation/:token");
  const token = (match1 ? params1?.token : match2 ? params2?.token : "") ?? "";
  const input = useMemo(() => ({ token }), [token]);
  const request = trpc.consultations.portal.get.useQuery(input, {
    enabled: Boolean(token),
    retry: false,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });
  const productsQuery = trpc.products.published.useQuery(undefined, { staleTime: 30_000 });
  const [preferredAt, setPreferredAt] = useState("");
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const reschedule = trpc.consultations.portal.reschedule.useMutation({
    onSuccess: () => { setMessage(t("portal.rescheduleSuccess")); setErrorMessage(""); request.refetch(); },
    onError: (error) => { setErrorMessage(error.message || t("portal.rescheduleError")); setMessage(""); },
  });
  if (request.isLoading) return <main className="customer-portal"><div className="portal-card">{t("portal.loading")}</div></main>;
  if (request.error || !request.data) {
    return (
      <main className="customer-portal">
        <div className="portal-card portal-error">
          <strong>{t("portal.errorTitle")}</strong>
          <p>{t("portal.errorDesc")}</p>
          <PortalReissueLinkSection /* consultationPortal.reissueLink */ />
        </div>
      </main>
    );
  }
  const item = request.data;
  const selectedProducts = (productsQuery.data ?? []).filter((product) => item.planJson.productIds.includes(product.id));

  return (
    <main className="customer-portal">
      <header className="portal-header">
        <span>{t("portal.subHeader")}</span>
        <b>{t("portal.headerTitle")}</b>
      </header>
      <section className="portal-card">
        <div className="portal-welcome">
          <div>
            <span>{t("portal.welcomeName", { name: item.name })}</span>
            <h1>{t("portal.welcomeTitleLine1")}<br />{t("portal.welcomeTitleLine2")}</h1>
          </div>
          <PackageCheck size={30} />
        </div>
        <div className="portal-stage">
          <span>{getStageLabel(item.leadStage, t)}</span>
          <b>{t("portal.stageTitle")}</b>
          <i />
        </div>
        <div className="portal-grid">
          <article>
            <CalendarClock size={17} />
            <span>{t("portal.preferredTimeLabel")}</span>
            <b>{new Date(item.preferredAt).toLocaleString(intlLocale)}</b>
          </article>
          <article>
            <ClipboardList size={17} />
            <span>{t("portal.selectedPlanLabel")}</span>
            <b>{t("portal.selectedPlanVal", { count: item.planJson.productIds.length, total: item.planJson.monthlyTotal.toLocaleString(intlLocale) })}</b>
          </article>
          <article>
            <MessageCircle size={17} />
            <span>{t("portal.preferredChannelLabel")}</span>
            <b>{getChannelLabel(item.preferredChannel, t)}</b>
          </article>
        </div>
        {selectedProducts.length > 0 && (
          <div className="portal-product-list">
            <span className="portal-product-list-label">{t("portal.selectedProductsTitle")}</span>
            <div className="portal-product-grid">
              {selectedProducts.map((product) => (
                <div key={product.id} className="portal-product-card">
                  <img src={product.image} alt="" loading="lazy" />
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
            <span>
              <b>{t("portal.rescheduleTitle")}</b>
              <small>{t("portal.rescheduleDesc")}</small>
            </span>
          </div>
          <input
            type="datetime-local"
            value={preferredAt}
            min={new Date(Date.now() + 60_000).toISOString().slice(0, 16)}
            onChange={(event) => setPreferredAt(event.target.value)}
            aria-label={t("a11y.portal.rescheduleTime")}
          />
          <Button
            disabled={!preferredAt || reschedule.isPending}
            onClick={() => reschedule.mutate({ token, preferredAt: new Date(preferredAt).toISOString() })}
          >
            {t("portal.rescheduleBtn")}
          </Button>
        </div>
        {message && <div className="portal-success"><CheckCircle2 size={15} /> {message}</div>}
        {errorMessage && <div className="portal-error-message"><X size={15} /> {errorMessage}</div>}

        {/* 맞춤 전자 견적서 카드 */}
        <div style={{ marginTop: "16px" }}>
          <PortalQuoteCard consultationId={String(item.id)} quote={item.quoteSnapshot} />
        </div>

        {/* 중도 해지 위약금 자가 진단 */}
        <div style={{ marginTop: "16px" }}>
          <PortalPenaltyCalculator
            termMonths={item.quoteSnapshot?.term ?? 60}
            monthlyFee={item.quoteSnapshot?.monthlyFee ?? 33900}
            category={selectedProducts[0]?.category}
          />
        </div>

        {/* 고객 만족도 평가 카드 */}
        <div style={{ marginTop: "20px" }}>
          <SatisfactionCard consultationId={String(item.id)} portalToken={token} />
        </div>

        {/* 비동기 문답 메시지 */}
        <div style={{ marginTop: "20px" }}>
          <PortalMessages consultationId={String(item.id)} portalToken={token} customerName={item.name} />
        </div>

        {/* 비대면 설치 요청서 */}
        <div style={{ marginTop: "20px" }}>
          <RemoteInstallRequest consultationId={String(item.id)} portalToken={token} />
        </div>

        {/* 본사 접수 진행 상태 및 타임라인 */}
        <div style={{ marginTop: "20px" }}>
          <PortalHqStatus leadStage={item.leadStage} />
        </div>

        {/* 본사 접수 보완 입력 폼 */}
        <div style={{ marginTop: "20px" }}>
          <PortalIntakeForm consultationId={String(item.id)} portalToken={token} />
        </div>

        {/* 렌탈 진행 절차 안내 */}
        <div style={{ marginTop: "20px" }}>
          <HowItWorks />
        </div>
      </section>
      <p className="portal-privacy">{t("portal.privacyNotice")}</p>
      <SiteFooter />
    </main>
  );
}
