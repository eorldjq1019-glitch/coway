import React, { useMemo, useRef, useEffect } from "react";
import { X, Trash2, ShoppingBag } from "lucide-react";
import { useStoreUi } from "./StoreUiContext";
import { STORE_TEXT } from "./storeTexts";
import { computeStoreCart } from "./storeCart";
import { cartTotalDisplay } from "./storeCartDrawer.logic";
import { useSheetFocusTrap } from "./useSheetFocusTrap";
import { trpc } from "@/lib/trpc";

export function StoreCartDrawer() {
  const { isCartOpen, closeCart, cartLines, removeFromCart, openConsult } = useStoreUi();
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  useSheetFocusTrap(isCartOpen, sheetRef, closeCart);

  useEffect(() => {
    if (isCartOpen) {
      closeBtnRef.current?.focus();
    }
  }, [isCartOpen]);

  const publishedQuery = trpc.products.published.useQuery(undefined, { enabled: isCartOpen, staleTime: 60000 });
  const pricingRulesQuery = trpc.pricingRules.get.useQuery(undefined, { enabled: isCartOpen, staleTime: 300000 });

  const typedProductIds = useMemo(() => {
    const set = new Set<string>();
    for (const l of cartLines) {
      if (typeof l.typeIndex === "number" && l.productId) set.add(l.productId);
    }
    return Array.from(set);
  }, [cartLines]);

  const detailQueries = trpc.useQueries((t) =>
    typedProductIds.map((id) => t.store.product({ id }, { enabled: isCartOpen, staleTime: 60000 }))
  );

  const productsById = useMemo(() => {
    const map: Record<string, any> = {};
    if (publishedQuery.data) {
      for (const prod of publishedQuery.data) map[prod.id] = { ...prod };
    }
    typedProductIds.forEach((id, idx) => {
      const detail = detailQueries[idx]?.data;
      if (detail && map[id]) map[id] = { ...map[id], typeOptions: detail.typeOptions };
    });
    return map;
  }, [publishedQuery.data, typedProductIds, detailQueries]);

  const computed = useMemo(() => {
    return computeStoreCart(cartLines, productsById, pricingRulesQuery.data);
  }, [cartLines, productsById, pricingRulesQuery.data]);

  const total = cartTotalDisplay(computed.knownTotal, computed.unknownCount);

  if (!isCartOpen) return null;

  const handleApplyAll = () => {
    closeCart();
    openConsult({ intent: "apply", items: cartLines, monthlyTotal: computed.knownTotal });
  };

  return (
    <div ref={sheetRef} className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={STORE_TEXT.cart}>
      <div className="fixed inset-0 bg-black/50 transition-opacity" onClick={closeCart} aria-hidden="true" />

      <div className="relative w-full md:max-w-md h-full bg-background border-l border-border flex flex-col z-10 shadow-[0_4px_16px_rgba(0,0,0,0.12)]">
        <div className="h-14 px-4 flex items-center justify-between border-b border-border">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-foreground" />
            <span className="font-bold text-base text-foreground">
              {STORE_TEXT.cartCountLabel(cartLines.length)}
            </span>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={closeCart}
            className="w-11 h-11 flex items-center justify-center text-foreground"
            aria-label={STORE_TEXT.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {computed.lines.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-12">
              <ShoppingBag className="w-10 h-10 text-muted-foreground/60" />
              <p className="text-sm text-muted-foreground">{STORE_TEXT.cartEmpty}</p>
            </div>
          ) : (
            computed.lines.map((line, idx) => {
              const product = productsById[line.productId];
              const variant = product?.variants?.find((v: any) => v.id === line.variantId) || product?.variants?.[0];
              const image = variant?.productImage || product?.thumbnailUrl;

              return (
                <div
                  key={`${line.productId}-${line.variantId || ""}-${line.term}-${line.careType}-${idx}`}
                  className="flex items-start gap-3 p-3 border border-border rounded-lg bg-background"
                >
                  {image ? (
                    <img src={image} alt="" className="w-16 h-16 object-contain rounded border border-border/50 shrink-0" />
                  ) : (
                    <div className="w-16 h-16 rounded border border-border shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-muted-foreground truncate">{product?.modelName || ""}</p>
                    <h4 className="text-sm font-semibold text-foreground truncate">
                      {line.typeLabel ? `${product?.name || line.productId} (${line.typeLabel})` : product?.name || line.productId}
                    </h4>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {STORE_TEXT.termMonths(line.term)} · {line.careType === "visit" ? STORE_TEXT.careTypeVisit : STORE_TEXT.careTypeSelf}
                    </p>
                    <p className="text-sm font-bold text-[#c2410c] mt-1">
                      {line.monthly !== null
                        ? `${STORE_TEXT.perMonth} ${line.monthly.toLocaleString()}${STORE_TEXT.won}`
                        : STORE_TEXT.consultNotice}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(idx)}
                    className="w-9 h-9 flex items-center justify-center text-muted-foreground hover:text-destructive shrink-0"
                    aria-label={STORE_TEXT.remove}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {computed.lines.length > 0 && (
          <div className="p-4 border-t border-border bg-background space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-foreground">{STORE_TEXT.total}</span>
              <div className="text-right">
                <span className="text-base font-bold text-foreground">
                  {total.amount ? `${STORE_TEXT.perMonth} ${total.amount}${STORE_TEXT.won}` : STORE_TEXT.consultNotice}
                </span>
                {total.unknownCount > 0 && (
                  <p className="text-xs text-muted-foreground">{STORE_TEXT.otherUnknownCount(total.unknownCount)}</p>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={closeCart}
                className="flex-1 h-11 border border-border rounded-lg text-sm font-semibold text-foreground hover:bg-accent"
              >
                {STORE_TEXT.continueShopping}
              </button>
              <button
                type="button"
                onClick={handleApplyAll}
                className="flex-1 h-11 bg-primary text-primary-foreground rounded-lg text-sm font-semibold hover:bg-primary/90"
              >
                {STORE_TEXT.applyAllCart}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
