import React from "react";
import { trpc } from "@/lib/trpc";
import { useHomeProducts } from "@/hooks/useHomeProducts";
import { GROWTH_TEXT } from "@/lib/growthText";
import { promotionsFor, relatedFor } from "@/lib/growthMatch";

type Rule = { id: string; name: string; message: string; productIds: string[] };
type GrowthData = { promotions: Rule[]; combos: Rule[] };

export function ProductBenefitStrip({ productId }: { productId: string }) {
  const growth = trpc.growthRules.public.useQuery(undefined, { staleTime: 300_000 });
  if (!productId || !growth.data) return null;
  return <StripBody productId={productId} data={growth.data} />;
}

function StripBody({ productId, data }: { productId: string; data: GrowthData }) {
  const { products } = useHomeProducts();
  const growth = { data };

  const promos = promotionsFor(productId, growth.data.promotions).slice(0, 2);
  const related = relatedFor(productId, growth.data.combos)
    .map((id) => (products as any[]).find((p) => p.id === id))
    .filter(Boolean);
  if (promos.length === 0 && related.length === 0) return null;

  return (
    <div className="space-y-2">
      {promos.map((p) => (
        <div key={p.id} className="rounded-lg border px-3 py-2 text-xs font-semibold">
          🎁 {p.name}{p.message ? ` — ${p.message}` : ""}
        </div>
      ))}
      {related.length > 0 && (
        <div>
          <p className="text-xs font-bold mb-1">{GROWTH_TEXT.related}</p>
          <div className="flex gap-2 overflow-x-auto">
            {related.map((p: any) => (
              <div key={p.id} className="flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs">
                {p.image && <img src={p.image} alt="" className="h-8 w-8 object-contain" />}
                <span>{p.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
