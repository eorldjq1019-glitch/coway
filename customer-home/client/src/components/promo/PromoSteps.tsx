import { useI18n } from "@/lib/i18n/useI18n";
import { PROMO } from "./promoContent";

export function PromoSteps() {
  const { t } = useI18n();

  return (
    <section className="w-full bg-background border-b border-border py-12 md:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="text-center sm:text-left">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {t("promo.steps.title")}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PROMO.steps.map((step, idx) => (
            <div
              key={step.key}
              className="border border-border rounded-lg p-5 bg-card flex flex-col space-y-3 text-left"
            >
              <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold font-mono">
                {idx + 1}
              </div>
              <h3 className="text-base font-bold text-foreground">
                {t(`${step.key}.title`)}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t(`${step.key}.desc`)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
