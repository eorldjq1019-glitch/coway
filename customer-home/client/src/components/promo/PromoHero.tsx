import { useI18n } from "@/lib/i18n/useI18n";
import { PROMO } from "./promoContent";

interface PromoHeroProps {
  onCta: () => void;
}

export function PromoHero({ onCta }: PromoHeroProps) {
  const { t } = useI18n();

  return (
    <section
      className="w-full relative overflow-hidden py-12 md:py-20 border-b border-[var(--border)]"
      style={{
        background: "linear-gradient(180deg, var(--promo-sky) 0%, var(--promo-sky-deep) 100%)",
      }}
    >
      {/* Clean waterdrop accents (radial gradient, no blur or glow) */}
      <div
        className="absolute -top-16 -left-16 w-80 h-80 rounded-full pointer-events-none select-none"
        style={{
          background: "radial-gradient(circle, rgba(255, 255, 255, 0.45) 0%, rgba(255, 255, 255, 0) 70%)",
        }}
        aria-hidden="true"
      />
      <div
        className="absolute top-1/4 right-8 w-60 h-60 rounded-full pointer-events-none select-none"
        style={{
          background: "radial-gradient(circle, rgba(255, 255, 255, 0.4) 0%, rgba(255, 255, 255, 0) 70%)",
        }}
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-16 left-1/3 w-72 h-72 rounded-full pointer-events-none select-none"
        style={{
          background: "radial-gradient(circle, rgba(255, 255, 255, 0.35) 0%, rgba(255, 255, 255, 0) 70%)",
        }}
        aria-hidden="true"
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          <div className="flex flex-col items-center lg:items-start text-center lg:text-left space-y-4">
            <span className="text-xs md:text-sm font-semibold tracking-wider text-[var(--promo-blue)] uppercase">
              {t("promo.brand")}
            </span>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-[var(--promo-navy)] leading-tight whitespace-pre-line">
              {t("promo.hero.title")}
            </h1>
            <p className="text-sm sm:text-base text-[var(--muted-foreground)] max-w-lg leading-relaxed">
              {t("promo.hero.sub")}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onCta}
                className="inline-flex items-center justify-center px-6 py-3 rounded-full text-sm font-semibold bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
              >
                {t("promo.hero.cta")}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-center">
            <div className="w-full max-w-sm aspect-square flex items-center justify-center p-4">
              <img
                src={PROMO.heroImage}
                alt={t("promo.brand")}
                width={400}
                height={400}
                fetchPriority="high"
                loading="eager"
                className="max-h-72 sm:max-h-80 w-auto object-contain"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
