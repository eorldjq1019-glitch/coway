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

        <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-10">
          {PROMO.benefits.map((benefit) => (
            <li key={benefit.key} className="border-t border-border py-4 space-y-1 text-left">
              <h3 className="text-sm font-bold text-foreground">{t(benefit.key)}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">{t(`${benefit.key}.desc`)}</p>
            </li>
          ))}
        </ul>

        <p className="text-xs text-muted-foreground pt-1">
          {t("promo.benefits.note")}
        </p>
      </div>
    </section>
  );
}
