import React from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { imageUrl } from "@/lib/productImageUrl";
import { PROMO } from "./promoContent";

interface PromoHeroProps {
  onCta: () => void;
}

export function PromoHero({ onCta }: PromoHeroProps) {
  const { t } = useI18n();

  return (
    <section
      className="w-full relative overflow-hidden py-12 md:py-20 border-b border-[var(--border)]"
      style={{ background: "var(--promo-sky)" }}
    >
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
            <div className="grid grid-cols-2 gap-3 w-full max-w-[18rem] sm:max-w-sm" aria-hidden="true">
              {PROMO.heroCollage.map((item, index) => (
                <div key={item.key} className="aspect-square rounded-lg border border-[var(--border)] bg-[var(--card)] p-3 flex items-center justify-center">
                  <img
                    src={imageUrl(item.image, "thumb")}
                    alt=""
                    width={160}
                    height={160}
                    // 4장 모두 첫 화면 안이라 lazy 이득이 없다 — 전부 eager(우선순위 high 는 첫 장만).
                    loading="eager"
                    fetchPriority={index === 0 ? "high" : "auto"}
                    decoding="async"
                    className="w-full h-full object-contain"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
