import React from "react";
import { useI18n } from "@/lib/i18n/useI18n";

const LIFE_ITEMS = [
  { key: "icepurifier", image: "/assets/life/life-icepurifier-cafe.webp" },
  { key: "air", image: "/assets/life/life-air-livingroom.webp" },
  { key: "bedroom", image: "/assets/life/life-bedroom-sunlight.webp" },
  { key: "softener", image: "/assets/life/life-softener-bath.webp" },
  { key: "clothes", image: "/assets/life/life-clothes-care.webp" },
] as const;

export function PromoLifestyle() {
  const { t } = useI18n();

  return (
    <section className="w-full border-b border-border py-12 md:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="text-center sm:text-left">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {t("promo.life.title")}
          </h2>
        </div>

        <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 sm:grid sm:grid-cols-3 sm:overflow-visible">
          {LIFE_ITEMS.map((item) => {
            const caption = t(`promo.life.${item.key}`);
            return (
              <div key={item.key} className="w-[78%] shrink-0 snap-start sm:w-auto">
                <img
                  src={item.image}
                  alt={caption}
                  width={670}
                  height={480}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-auto rounded-lg border border-[var(--border)] object-cover"
                />
                <p className="mt-2 text-sm font-medium text-foreground">
                  {caption}
                </p>
              </div>
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground pt-2">
          {t("promo.life.note")}
        </p>
      </div>
    </section>
  );
}
