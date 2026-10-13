import React, { useMemo, useState } from "react";
import type { Product } from "@/components/home/types";
import type { CatalogStatus } from "@/hooks/useHomeProducts";
import { CatalogUnavailable } from "@/components/home/CatalogUnavailable";
import { EmptyCatalogNotice } from "@/components/home/1an/EmptyCatalogNotice";
import { MobileProductModelSheet } from "@/components/home/1an/MobileProductModelSheet";
import { MobileProductModelSheetPrice } from "@/components/home/1an/MobileProductModelSheetPrice";
import { useProductImageFallback } from "@/hooks/useProductImageFallback";
import { SHOWROOM_LIST_TEXT as TXT } from "@/lib/showroomListText";

interface ShowroomListModeProps {
  products: Product[];
  status: CatalogStatus;
  onRetry: () => void;
  selectedIds: string[];
  onToggleProduct: (p: Product) => void;
  onConsult: () => void;
}

export function ShowroomListMode({ products, status, onRetry, selectedIds, onToggleProduct, onConsult }: ShowroomListModeProps) {
  const { getProductImageOnError } = useProductImageFallback();
  const [open, setOpen] = useState<{ category: string; productId: string } | null>(null);

  const groups = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const p of products) map.set(p.category, [...(map.get(p.category) ?? []), p]);
    return Array.from(map.entries());
  }, [products]);

  const count = selectedIds.length;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 bg-background text-foreground">
      <header className="flex items-start justify-between gap-3 mb-6">
        <div className="min-w-0">
          <h1 className="text-xl font-bold">{TXT.title}</h1>
          <p className="text-sm text-muted-foreground break-keep">{TXT.desc}</p>
        </div>
        <button type="button" onClick={onConsult} className="shrink-0 px-4 py-2 rounded-lg bg-primary text-white text-sm font-bold">
          {TXT.consult}{count > 0 ? ` (${count})` : ""}
        </button>
      </header>

      {status === "loading" && <p className="text-sm text-muted-foreground">{TXT.loading}</p>}
      {status === "error" && <CatalogUnavailable onRetry={onRetry} />}
      {status === "empty" && <EmptyCatalogNotice status="empty" onRetry={onRetry} onOpenConsult={onConsult} />}

      {status === "ready" && groups.map(([category, items]) => (
        <section key={category} className="mb-8">
          <h2 className="text-base font-bold mb-3">{category}</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {items.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setOpen({ category, productId: p.id })}
                className="relative text-left border border-border rounded-lg p-2 bg-background"
              >
                {selectedIds.includes(p.id) && (
                  <span className="absolute top-2 right-2 text-[11px] px-1.5 py-0.5 rounded bg-foreground text-background">{TXT.added}</span>
                )}
                <div className="aspect-square flex items-center justify-center overflow-hidden">
                  <img src={p.image} alt={p.name} className="max-h-full max-w-full object-contain" onError={getProductImageOnError(p.category || p.id)} />
                </div>
                <div className="text-sm font-semibold mt-2 line-clamp-2 break-keep">{p.name}</div>
                <MobileProductModelSheetPrice fee={p.monthlyFee} />
              </button>
            ))}
          </div>
        </section>
      ))}

      {open && (
        <MobileProductModelSheet
          isOpen
          onClose={() => setOpen(null)}
          categoryKey={open.category}
          categoryName={open.category}
          selectedModelId={open.productId}
          products={products}
          status={status}
          onRetry={onRetry}
          onSelectModel={(m) => { if (!selectedIds.includes(m.id)) onToggleProduct(m); }}
          onAddToCart={(m) => onToggleProduct(m)}
          isAddedToCart={selectedIds.includes(open.productId)}
          onOpenConsult={onConsult}
        />
      )}
    </main>
  );
}
