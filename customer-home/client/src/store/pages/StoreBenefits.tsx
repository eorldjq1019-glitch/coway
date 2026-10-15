import React from "react";
import { useRoute, useLocation, Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { bannersByKind } from "../storePageLogic";
import { STORE_BENEFITS_TITLE } from "@shared/storeTitles";
import { STORE_TEXT } from "../storeTexts";
import { StoreLayout } from "../StoreLayout";
import { StoreSkeleton } from "../StoreSkeleton";
import { useStoreTitle } from "../useStoreTitle";

type BenefitTab = "promotion" | "card" | "gift";

export function StoreBenefits() {
  useStoreTitle(STORE_BENEFITS_TITLE);
  const [, params] = useRoute("/benefits/:tab");
  const [, setLocation] = useLocation();

  const rawTab = params?.tab || "promotion";
  const activeTab: BenefitTab = rawTab === "card" || rawTab === "gift" ? rawTab : "promotion";

  const { data: allBanners, isLoading: isBannerLoading } = trpc.store.banners.useQuery();
  const { data: pricingRules, isLoading: isRulesLoading } = trpc.pricingRules.get.useQuery();

  const promoBanners = bannersByKind(allBanners || [], "benefit");
  const giftBanners = bannersByKind(allBanners || [], "gift");
  const cards = pricingRules?.cards || [];

  return (
    <StoreLayout>
      <div className="py-4 md:py-8">
        <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
          {STORE_TEXT.navBenefits}
        </h1>

        {/* 탭 네비게이션 */}
        <div className="flex border-b border-border mb-8 overflow-x-auto scrollbar-none">
          {[
            { id: "promotion" as const, label: STORE_TEXT.benefitTabPromo },
            { id: "card" as const, label: STORE_TEXT.benefitTabCard },
            { id: "gift" as const, label: STORE_TEXT.benefitTabGift },
          ].map((tab) => (
            <Link
              key={tab.id}
              href={`/benefits/${tab.id}`}
              className={`px-6 py-3 text-sm font-semibold border-b-2 whitespace-nowrap min-h-[44px] flex items-center justify-center transition-colors ${
                activeTab === tab.id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>

        {isBannerLoading || isRulesLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <StoreSkeleton className="aspect-video rounded-xl" />
            <StoreSkeleton className="aspect-video rounded-xl" />
          </div>
        ) : activeTab === "promotion" ? (
          promoBanners.length === 0 ? (
            <p className="text-sm text-muted-foreground py-16 text-center">{STORE_TEXT.reviewsEmpty}</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {promoBanners.map((b) => (
                <a
                  key={b.id}
                  href={b.linkUrl}
                  className="group block rounded-xl overflow-hidden border border-border bg-card shadow-sm hover:border-primary/60 transition-colors"
                >
                  <div className="aspect-[16/9] w-full overflow-hidden bg-muted/30">
                    <img src={b.imageUrl} alt={b.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  </div>
                  {(b.title || b.subtitle) && (
                    <div className="p-4">
                      {b.subtitle && <p className="text-xs text-muted-foreground mb-1">{b.subtitle}</p>}
                      <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors">{b.title}</h3>
                    </div>
                  )}
                </a>
              ))}
            </div>
          )
        ) : activeTab === "gift" ? (
          giftBanners.length === 0 ? (
            <p className="text-sm text-muted-foreground py-16 text-center">{STORE_TEXT.reviewsEmpty}</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {giftBanners.map((b) => (
                <a
                  key={b.id}
                  href={b.linkUrl}
                  className="group block rounded-xl overflow-hidden border border-border bg-card shadow-sm hover:border-primary/60 transition-colors"
                >
                  <div className="aspect-[16/9] w-full overflow-hidden bg-muted/30">
                    <img src={b.imageUrl} alt={b.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  </div>
                  {(b.title || b.subtitle) && (
                    <div className="p-4">
                      {b.subtitle && <p className="text-xs text-muted-foreground mb-1">{b.subtitle}</p>}
                      <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors">{b.title}</h3>
                    </div>
                  )}
                </a>
              ))}
            </div>
          )
        ) : (
          /* 카드 혜택 표 */
          <div className="space-y-6 max-w-4xl">
            <h2 className="text-lg font-bold text-foreground mb-4">{STORE_TEXT.cardTableTitle}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {cards.map((c: any) => (
                <div key={c.issuer} className="border border-border rounded-xl p-5 bg-card shadow-sm">
                  <h3 className="font-bold text-base text-foreground mb-3">{c.issuer}</h3>
                  <div className="space-y-2 text-xs">
                    {c.tiers?.map((t: any, idx: number) => (
                      <div key={idx} className="flex justify-between items-center py-1.5 border-b border-border/40 text-muted-foreground">
                        <span>{STORE_TEXT.cardMinSpendDesc(t.minSpend || 0)}</span>
                        <span className="font-bold text-[#c2410c] text-sm">
                          {STORE_TEXT.cardDiscountDesc(t.discount || 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </StoreLayout>
  );
}

export default StoreBenefits;
