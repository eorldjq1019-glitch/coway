import { useI18n } from "@/lib/i18n/useI18n";
import { PROMO } from "./promoContent";

export function PromoBenefits() {
  const { t } = useI18n();

  return (
    <section className="w-full bg-background border-b border-border py-12 md:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="text-center sm:text-left">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {t("promo.benefits.title")}
          </h2>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {PROMO.benefits.map((benefit, idx) => (
            <div
              key={benefit.key}
              className="border border-border rounded-lg p-4 bg-card border-l-4 border-l-[var(--promo-blue)] flex flex-col justify-between space-y-3 text-left"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold bg-accent text-[var(--promo-blue)]">
                  {idx + 1}
                </span>
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-foreground">
                  {t(benefit.key)}
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t(`${benefit.key}.desc`)}
                </p>
              </div>
            </div>
          ))}
        </div>

        <p className="text-xs text-muted-foreground pt-1">
          {t("promo.benefits.note")}
        </p>
      </div>
    </section>
  );
}
