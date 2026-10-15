import React, { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { STORE_TEXT } from "../storeTexts";
import { StoreProductCard } from "../StoreProductCard";

interface ProductCombosProps {
  productId: string;
}

export function ProductCombos({ productId }: ProductCombosProps) {
  const { data: growthRules } = trpc.growthRules.public.useQuery();
  const { data: published } = trpc.products.published.useQuery();
  const { data: pricingRules } = trpc.pricingRules.get.useQuery();

  const productsById = useMemo(() => {
    const map: Record<string, any> = {};
    for (const p of published || []) map[p.id] = p;
    return map;
  }, [published]);

  const comboProducts = useMemo(() => {
    const combos = growthRules?.combos || [];
    const relatedIds = new Set<string>();

    for (const c of combos) {
      if (c.productIds?.includes(productId)) {
        for (const id of c.productIds) {
          if (id !== productId) relatedIds.add(id);
        }
      }
    }

    return Array.from(relatedIds).map((id) => productsById[id]).filter(Boolean).slice(0, 4);
  }, [growthRules, productId, productsById]);

  if (comboProducts.length === 0) return null;

  return (
    <section className="mt-16 pt-8 border-t border-border">
      <h3 className="text-lg md:text-xl font-bold text-foreground mb-6">
        {STORE_TEXT.relatedCombos}
      </h3>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        {comboProducts.map((p) => (
          <StoreProductCard key={p.id} product={p} rules={pricingRules} />
        ))}
      </div>
    </section>
  );
}

export default ProductCombos;
