import { useEffect, useRef, useState } from "react";
import { useRoute } from "wouter";
import { useI18n } from "@/lib/i18n/useI18n";
import { SiteFooter } from "@/components/home/SiteFooter";
import { PromoCategoryKey } from "@/components/promo/promoContent";
import { useBarState } from "@/components/promo/useBarState";
import { normalizeLandingSlug } from "@/components/promo/landingSlug";
import { usePromoSubmit } from "@/components/promo/usePromoSubmit";
import { PromoHero } from "@/components/promo/PromoHero";
import { PromoBenefits } from "@/components/promo/PromoBenefits";
import { PromoProducts } from "@/components/promo/PromoProducts";
import { PromoLifestyle } from "@/components/promo/PromoLifestyle";
import { PromoWhy } from "@/components/promo/PromoWhy";
import { PromoSteps } from "@/components/promo/PromoSteps";
import { PromoCta } from "@/components/promo/PromoCta";
import { PromoConsultBar } from "@/components/promo/PromoConsultBar";
import "@/components/promo/promo.css";

export default function Promo() {
  const { t } = useI18n();
  const barRef = useRef<HTMLDivElement>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const barState = useBarState();

  const [, paramsSlug] = useRoute("/p/:slug");
  const [, paramsLangSlug] = useRoute("/:lang/p/:slug");
  const rawSlug = paramsSlug?.slug ?? paramsLangSlug?.slug;
  const landingSlug = normalizeLandingSlug(rawSlug);
  usePromoSubmit(landingSlug);

  const [selectedProductId, setSelectedProductId] = useState<string | undefined>(undefined);
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<PromoCategoryKey | undefined>(undefined);

  useEffect(() => {
    const title = t("promo.docTitle");
    if (title) {
      document.title = title;
    }
  }, [t]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const prevBg = document.body.style.backgroundColor;
    document.body.style.backgroundColor = "#ffffff";

    const href = `${window.location.origin}${window.location.pathname}`;
    const existing = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    let created = false;
    let link = existing;
    const prevHref = existing ? existing.getAttribute("href") : null;

    if (!link) {
      link = document.createElement("link");
      link.setAttribute("rel", "canonical");
      document.head.appendChild(link);
      created = true;
    }
    link.setAttribute("href", href);

    return () => {
      document.body.style.backgroundColor = prevBg;
      if (created && link?.parentNode) {
        link.parentNode.removeChild(link);
      } else if (link && prevHref !== null) {
        link.setAttribute("href", prevHref);
      } else if (link && prevHref === null) {
        link.removeAttribute("href");
      }
    };
  }, []);

  const handleCta = () => {
    barState.expand();
    if (barRef.current) {
      barRef.current.scrollIntoView({ block: "end", behavior: "smooth" });
    }
  };

  const handleSelectProduct = (productId: string, slug: PromoCategoryKey) => {
    setSelectedProductId(productId);
    setSelectedCategorySlug(slug);
  };

  return (
    <div className="promo-theme min-h-screen bg-background text-foreground flex flex-col antialiased pb-24 lg:pb-48">
      <meta name="robots" content="noindex" />
      <main className="flex-1">
        <PromoHero onCta={handleCta} />
        <PromoBenefits />
        <PromoProducts
          selectedProductId={selectedProductId}
          onSelectProduct={handleSelectProduct}
          onCta={handleCta}
        />
        <PromoLifestyle />
        <PromoWhy />
        <PromoSteps />
        <PromoCta onCta={handleCta} />
      </main>

      <SiteFooter />

      <PromoConsultBar
        expanded={barState.expanded}
        done={barState.done}
        onExpand={barState.expand}
        onCollapse={barState.collapse}
        onToggle={barState.toggle}
        onSuccess={barState.markSuccess}
        selectedProductId={selectedProductId}
        selectedCategorySlug={selectedCategorySlug}
        barRef={barRef}
        firstFieldRef={firstFieldRef}
      />
    </div>
  );
}
