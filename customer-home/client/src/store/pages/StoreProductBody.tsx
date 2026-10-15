import React, { useState, useMemo, useEffect } from "react";
import { useRoute } from "wouter";
import { ShoppingBag } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { storeProductTitle, STORE_NOT_FOUND_TITLE } from "@shared/storeTitles";
import { useStoreUi } from "../StoreUiContext";
import { useStoreTitle } from "../useStoreTitle";
import { displayQuote, ctaPayload } from "../storePageLogic";
import { availableTerms, availableCareTypes, promotionBadges } from "../storePrice";
import { STORE_TEXT } from "../storeTexts";
import { StoreNotFound } from "../StoreNotFound";
import { StoreSkeleton } from "../StoreSkeleton";
import { ProductGallery } from "../product/ProductGallery";
import { ProductOptions } from "../product/ProductOptions";
import { ProductPriceBox } from "../product/ProductPriceBox";
import { ProductTabs } from "../product/ProductTabs";
import { ProductCombos } from "../product/ProductCombos";
import { ProductMobileBottomBar } from "../product/ProductMobileBottomBar";
import type { TermMonths, CareType } from "@shared/pricing";

export function StoreProductBody() {
  const [, params] = useRoute("/product/:id");
  const id = params?.id || "";
  const { openConsult, addToCart, openCart } = useStoreUi();

  const { data: product, isLoading: isProdLoading } = trpc.store.product.useQuery({ id }, { enabled: Boolean(id) });
  const { data: pricingRules } = trpc.pricingRules.get.useQuery();

  const title = isProdLoading
    ? null
    : product
      ? storeProductTitle(product.name, product.model)
      : STORE_NOT_FOUND_TITLE;
  useStoreTitle(title);

  const terms = useMemo(() => availableTerms(product?.priceTable), [product]);
  const defaultTerm = terms.length > 0 ? terms[terms.length - 1] : (60 as TermMonths);

  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [selectedTerm, setSelectedTerm] = useState<TermMonths>(defaultTerm);
  const [selectedCareType, setSelectedCareType] = useState<CareType>("visit");
  const [selectedCardIssuer, setSelectedCardIssuer] = useState<string>("");

  useEffect(() => {
    if (product?.variants?.length && !selectedVariantId) setSelectedVariantId(product.variants[0].id);
  }, [product, selectedVariantId]);

  useEffect(() => {
    if (terms.length > 0 && !terms.includes(selectedTerm)) setSelectedTerm(terms[terms.length - 1]);
  }, [terms, selectedTerm]);

  const careTypes = useMemo(() => availableCareTypes(product?.priceTable, selectedTerm), [product, selectedTerm]);

  useEffect(() => {
    if (careTypes.length > 0 && !careTypes.includes(selectedCareType)) setSelectedCareType(careTypes[0]);
  }, [careTypes, selectedCareType]);

  const quote = useMemo(() => {
    if (!product) return null;
    return displayQuote(product, pricingRules, { term: selectedTerm, careType: selectedCareType, cardIssuer: selectedCardIssuer || undefined });
  }, [product, pricingRules, selectedTerm, selectedCareType, selectedCardIssuer]);

  const badges = useMemo(() => promotionBadges(product?.promotions, { term: selectedTerm, channel: "general" }), [product, selectedTerm]);

  if (isProdLoading) {
    return (
      <div className="py-6 grid grid-cols-1 md:grid-cols-2 gap-8">
        <StoreSkeleton className="aspect-square rounded-xl" />
        <div className="space-y-4">
          <StoreSkeleton className="w-48 h-8 rounded" />
          <StoreSkeleton className="w-full h-32 rounded-lg" />
          <StoreSkeleton className="w-full h-48 rounded-lg" />
        </div>
      </div>
    );
  }

  if (!product) return <StoreNotFound />;

  const selection = { variantId: selectedVariantId, term: selectedTerm, careType: selectedCareType };
  const handleAddToCart = () => { addToCart({ productId: product.id, ...selection }); openCart(); };
  const handleConsult = () => openConsult(ctaPayload("consult", product, selection, quote) as any);
  const handleApply = () => openConsult(ctaPayload("apply", product, selection, quote) as any);
  const handlePurchase = () => openConsult(ctaPayload("purchase", product, selection, quote) as any);

  return (
    <div className="py-4 md:py-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
        <ProductGallery product={product} selectedVariantId={selectedVariantId} />

        <div className="flex flex-col gap-4">
          <div>
            <p className="text-xs text-muted-foreground font-mono mb-1">{product.modelCode || product.model || ""}</p>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-2">{product.name}</h1>
            {badges.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {badges.map((b) => (
                  <span key={b.id} className="px-2 py-0.5 text-xs font-semibold rounded bg-[#c2410c]/10 text-[#c2410c]">{b.text}</span>
                ))}
              </div>
            )}
          </div>

          <ProductPriceBox quote={quote} selectedCardIssuer={selectedCardIssuer} />

          <ProductOptions
            product={product}
            rules={pricingRules}
            selectedVariantId={selectedVariantId}
            onSelectVariant={setSelectedVariantId}
            selectedTerm={selectedTerm}
            onSelectTerm={setSelectedTerm}
            availableTermsList={terms}
            selectedCareType={selectedCareType}
            onSelectCareType={setSelectedCareType}
            availableCareList={careTypes}
            selectedCardIssuer={selectedCardIssuer}
            onSelectCardIssuer={setSelectedCardIssuer}
          />

          <div className="hidden md:flex flex-col gap-2.5 pt-2">
            <div className="flex items-center gap-2">
              <button type="button" onClick={handleAddToCart} className="px-4 py-3 rounded-lg border border-border flex items-center justify-center hover:bg-muted/40 min-h-[44px]" aria-label={STORE_TEXT.addToCart}>
                <ShoppingBag className="w-5 h-5 text-foreground" />
              </button>
              <button type="button" onClick={handleConsult} className="flex-1 py-3 px-4 rounded-lg border border-primary text-primary font-bold text-sm hover:bg-primary/5 min-h-[44px]">
                {STORE_TEXT.btnConsult}
              </button>
              <button type="button" onClick={handleApply} className="flex-1 py-3 px-4 rounded-lg bg-primary text-primary-foreground font-bold text-sm hover:bg-primary/90 shadow-sm min-h-[44px]">
                {STORE_TEXT.btnApply}
              </button>
            </div>
            <button type="button" onClick={handlePurchase} className="w-full py-2.5 text-xs text-muted-foreground hover:text-foreground underline text-center">
              {STORE_TEXT.btnPurchase}
            </button>
          </div>
        </div>
      </div>

      <ProductTabs product={product} rules={pricingRules} />
      <ProductCombos productId={product.id} />
      <ProductMobileBottomBar onAddToCart={handleAddToCart} onConsult={handleConsult} onApply={handleApply} />
    </div>
  );
}

export default StoreProductBody;
