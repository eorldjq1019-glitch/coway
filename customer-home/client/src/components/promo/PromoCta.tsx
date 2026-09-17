import { useI18n } from "@/lib/i18n/useI18n";

interface PromoCtaProps {
  onCta: () => void;
}

export function PromoCta({ onCta }: PromoCtaProps) {
  const { t } = useI18n();

  return (
    <section className="w-full bg-muted/30 border-b border-border py-12 md:py-16 text-center">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-4">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
          {t("promo.hero.title")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("promo.hero.sub")}
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={onCta}
            className="inline-flex items-center justify-center px-8 py-3.5 rounded-lg text-sm font-semibold bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
          >
            {t("promo.bar.submit")}
          </button>
        </div>
      </div>
    </section>
  );
}
