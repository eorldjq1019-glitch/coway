import { useI18n } from "@/lib/i18n/useI18n";
import { PROMO } from "./promoContent";

export function PromoWhy() {
  const { t } = useI18n();

  return (
    <section className="w-full bg-muted/20 border-b border-border py-12 md:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="text-center sm:text-left">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {t("promo.why.title")}
          </h2>
        </div>

        <div className="space-y-4 max-w-3xl">
          {PROMO.why.map((sentenceKey) => (
            <div
              key={sentenceKey}
              className="p-4 rounded-lg border border-border bg-background"
            >
              <p className="text-sm sm:text-base text-foreground leading-relaxed">
                {t(sentenceKey)}
              </p>
            </div>
          ))}
        </div>

        <p className="text-xs text-muted-foreground pt-2">
          {t("promo.why.source")}
        </p>
      </div>
    </section>
  );
}
