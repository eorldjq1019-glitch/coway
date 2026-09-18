import { useMemo } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { formatWon } from "@/lib/formatMoney";
import { useHomeProducts } from "@/hooks/useHomeProducts";
import { PROMO, PromoCategoryKey } from "./promoContent";

interface PromoProductsProps {
  selectedProductId?: string;
  onSelectProduct?: (productId: string, categorySlug: PromoCategoryKey) => void;
  onCta?: () => void;
}

interface DisplayProduct {
  id: string;
  name: string;
  categorySlug: PromoCategoryKey;
  image: string;
  monthlyFee: number | null | undefined;
}

export function PromoProducts({
  selectedProductId,
  onSelectProduct,
  onCta,
}: PromoProductsProps) {
  const { t } = useI18n();
  const { products, status } = useHomeProducts();

  const curatedProducts = useMemo<DisplayProduct[]>(() => {
    if (!products || products.length === 0) return [];

    const result: DisplayProduct[] = [];
    for (const slug of PROMO.productOrder) {
      const categoryLabel = PROMO.categoryMap[slug];
      const matched = products.filter((p) => p.category === categoryLabel);
      const topItems = matched.slice(0, PROMO.maxPerCategory);

      for (const item of topItems) {
        result.push({
          id: item.id,
          name: item.name,
          categorySlug: slug,
          image: PROMO.categoryImage[slug] || item.image || PROMO.heroImage,
          monthlyFee: item.monthlyFee,
        });
      }
    }
    return result;
  }, [products]);

  const handleCardClick = (productId: string, slug: PromoCategoryKey) => {
    onSelectProduct?.(productId, slug);
    onCta?.();
  };

  return (
    <section className="w-full bg-background border-b border-border py-12 md:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="text-center sm:text-left">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {t("promo.products.title")}
          </h2>
        </div>

        {status === "loading" && (
          <div className="py-12 text-center text-sm text-muted-foreground">
            <div className="h-6 w-32 bg-muted rounded animate-pulse mx-auto" />
          </div>
        )}

        {(status === "error" || (status === "ready" && curatedProducts.length === 0)) && (
          <div className="py-8 text-center text-sm text-muted-foreground">
            {t("promo.products.askPrice")}
          </div>
        )}

        {status === "ready" && curatedProducts.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {curatedProducts.map((prod) => {
              const formattedPrice = formatWon(prod.monthlyFee, {
                suffix: "~",
                inquiryLabel: t("promo.products.askPrice"),
                t,
              });
              const isSelected = selectedProductId === prod.id;

              return (
                <button
                  type="button"
                  key={prod.id}
                  onClick={() => handleCardClick(prod.id, prod.categorySlug)}
                  className={`relative overflow-hidden border rounded-lg p-4 bg-card transition-colors flex flex-col items-center text-center space-y-3 cursor-pointer group hover:border-[var(--promo-blue)] ${
                    isSelected
                      ? "border-[var(--promo-blue)]"
                      : "border-border hover:bg-muted/30"
                  }`}
                >
                  {isSelected && (
                    <div
                      className="absolute top-0 inset-x-0 h-1 bg-[var(--promo-blue)] pointer-events-none"
                      aria-hidden="true"
                    />
                  )}
                  <div className="w-full aspect-square max-h-48 flex items-center justify-center p-2">
                    <img
                      src={prod.image}
                      alt={prod.name}
                      width={240}
                      height={240}
                      loading="lazy"
                      className="max-h-40 w-auto object-contain group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <div className="w-full space-y-1 text-left">
                    <h3 className="text-sm font-semibold text-foreground line-clamp-1">
                      {prod.name}
                    </h3>
                    <p className="text-sm font-bold text-foreground">
                      {formattedPrice}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
