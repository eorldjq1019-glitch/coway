import React from "react";
import { trpc } from "@/lib/trpc";
import { bannersByKind } from "../storePageLogic";
import { STORE_TEXT } from "../storeTexts";

export function HomeRecommendSection() {
  const { data: allBanners, isLoading } = trpc.store.banners.useQuery();
  const banners = bannersByKind(allBanners || [], "recommend");

  if (isLoading || banners.length === 0) return null;

  return (
    <section className="mb-12">
      <h2 className="text-xl md:text-2xl font-bold text-foreground mb-6">
        {STORE_TEXT.recommendSectionTitle}
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {banners.map((b) => (
          <a
            key={b.id}
            href={b.linkUrl}
            className="group block rounded-xl overflow-hidden border border-border bg-card shadow-sm hover:border-primary/60 transition-colors"
          >
            <div className="aspect-[16/9] w-full overflow-hidden bg-muted/30">
              <img
                src={b.imageUrl}
                alt={b.title}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>
            {(b.title || b.subtitle) && (
              <div className="p-4">
                {b.subtitle && (
                  <p className="text-xs text-muted-foreground mb-1">{b.subtitle}</p>
                )}
                <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors">
                  {b.title}
                </h3>
              </div>
            )}
          </a>
        ))}
      </div>
    </section>
  );
}

export default HomeRecommendSection;
