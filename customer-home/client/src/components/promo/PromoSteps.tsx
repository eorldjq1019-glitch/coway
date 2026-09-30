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

        <ol className="grid grid-cols-1 md:grid-cols-3 gap-x-8">
          {PROMO.steps.map((step, idx) => (
            <li key={step.key} className="border-t border-border py-4 space-y-2 text-left">
              <span className="text-xs font-semibold text-[var(--promo-blue)]">{String(idx + 1).padStart(2, "0")}</span>
              <h3 className="text-base font-bold text-foreground">{t(`${step.key}.title`)}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{t(`${step.key}.desc`)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
