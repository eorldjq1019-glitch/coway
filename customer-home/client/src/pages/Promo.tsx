import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { SiteFooter } from "@/components/home/SiteFooter";
import { PromoCategoryKey } from "@/components/promo/promoContent";
import { useBarState } from "@/components/promo/useBarState";
import { PromoHero } from "@/components/promo/PromoHero";
import { PromoBenefits } from "@/components/promo/PromoBenefits";
import { PromoProducts } from "@/components/promo/PromoProducts";
import { PromoWhy } from "@/components/promo/PromoWhy";
import { PromoSteps } from "@/components/promo/PromoSteps";
import { PromoCta } from "@/components/promo/PromoCta";
import { PromoConsultBar } from "@/components/promo/PromoConsultBar";

export default function Promo() {
  const { t } = useI18n();
  const barRef = useRef<HTMLDivElement>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const barState = useBarState();

  const [selectedProductId, setSelectedProductId] = useState<string | undefined>(undefined);
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<PromoCategoryKey | undefined>(undefined);

  useEffect(() => {
    const title = t("promo.docTitle");
    if (title) {
      document.title = title;
    }
  }, [t]);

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
    <div className="min-h-screen bg-background text-foreground flex flex-col antialiased pb-24 md:pb-32">
      <main className="flex-1">
        <PromoHero onCta={handleCta} />
        <PromoBenefits />
        <PromoProducts
          onSelectProduct={handleSelectProduct}
          onCta={handleCta}
        />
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
