import React, { useState, useMemo, useEffect } from "react";
import { useRoute } from "wouter";
import { ShoppingBag } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { storeProductTitle, STORE_NOT_FOUND_TITLE, STORE_HOME_TITLE } from "@shared/storeTitles";
import { useStoreUi } from "../StoreUiContext";
import { useStoreTitle } from "../useStoreTitle";
import { displayQuote, ctaPayload } from "../storePageLogic";
import { availableTerms, availableCareTypes, promotionBadges } from "../storePrice";
import { typeOptionsOf, activePriceTable, variantsForType, cellExtras } from "../storeTypeOptions";
import { STORE_TEXT } from "../storeTexts";
import { StoreNotFound } from "../StoreNotFound";
import { StoreSkeleton } from "../StoreSkeleton";
import { StoreQueryError } from "../StoreQueryError";
import { ProductGallery } from "../product/ProductGallery";
import { ProductOptions } from "../product/ProductOptions";
import { ProductPriceBox } from "../product/ProductPriceBox";
import { ProductTabs } from "../product/ProductTabs";
import { ProductManuals } from "../product/ProductManuals";
import { ProductReviews } from "../product/ProductReviews";
import { ProductCombos } from "../product/ProductCombos";
import { ProductMobileBottomBar } from "../product/ProductMobileBottomBar";
import { StoreBreadcrumb, findDeepestCategoryForProduct, productBreadcrumbItems } from "../StoreBreadcrumb";
import { formatAsOfDate } from "@shared/priceDisclosure";
import { displayModel } from "@shared/displayModel";
import type { TermMonths, CareType } from "@shared/pricing";

export function StoreProductBody() {
  const [, params] = useRoute("/product/:id");
  const id = params?.id || "";
  const { openConsult, addToCart, openCart } = useStoreUi();

  const productQuery = trpc.store.product.useQuery({ id }, { enabled: Boolean(id) });
  const pricingRulesQuery = trpc.pricingRules.get.useQuery();
  const catQuery = trpc.store.categories.useQuery();
  const product = productQuery.data;
  const isProdLoading = productQuery.isLoading;
  const pricingRules = pricingRulesQuery.data;
  const isError = productQuery.isError || pricingRulesQuery.isError;

  const handleRetry = () => {
    if (productQuery.isError) productQuery.refetch();
    if (pricingRulesQuery.isError) pricingRulesQuery.refetch();
  };

  const title = isProdLoading ? null : isError ? STORE_HOME_TITLE : product ? storeProductTitle(product.name, product.model) : STORE_NOT_FOUND_TITLE;
  useStoreTitle(title);

  const [selectedTypeIndex, setSelectedTypeIndex] = useState<number>(0);
  const typeOptions = useMemo(() => typeOptionsOf(product), [product]);
  const activeTypeOption = typeOptions[selectedTypeIndex] || null;
  const pt = useMemo(() => activePriceTable(product, selectedTypeIndex), [product, selectedTypeIndex]);
  const productWithPt = useMemo(() => (product ? { ...product, priceTable: pt } : null), [product, pt]);

  const deepestCategory = useMemo(() => findDeepestCategoryForProduct(catQuery.data, product?.id || ""), [catQuery.data, product?.id]);
  const breadcrumbs = useMemo(() => productBreadcrumbItems(product?.name, deepestCategory), [product?.name, deepestCategory]);

  const terms = useMemo(() => availableTerms(pt), [pt]);
  const defaultTerm = terms.length > 0 ? terms[terms.length - 1] : (60 as TermMonths);

  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [selectedTerm, setSelectedTerm] = useState<TermMonths>(defaultTerm);
  const [selectedCareType, setSelectedCareType] = useState<CareType>("visit");
  const [selectedCardIssuer, setSelectedCardIssuer] = useState<string>("");

  const variantsForColor = useMemo(
    () => variantsForType(product?.variants, activeTypeOption),
    [product?.variants, activeTypeOption]
  );

  useEffect(() => {
    if (variantsForColor.length > 0) {
      const exists = variantsForColor.some((v: any) => v.id === selectedVariantId);
      if (!exists) setSelectedVariantId(variantsForColor[0].id);
    }
  }, [variantsForColor, selectedVariantId]);

  useEffect(() => {
    if (terms.length > 0 && !terms.includes(selectedTerm)) setSelectedTerm(terms[terms.length - 1]);
  }, [terms, selectedTerm]);

  const careTypes = useMemo(() => availableCareTypes(pt, selectedTerm), [pt, selectedTerm]);

  useEffect(() => {
    if (careTypes.length > 0 && !careTypes.includes(selectedCareType)) setSelectedCareType(careTypes[0]);
  }, [careTypes, selectedCareType]);

  const quote = useMemo(() => {
    if (!productWithPt) return null;
    return displayQuote(productWithPt, pricingRules, {
      term: selectedTerm,
      careType: selectedCareType,
      cardIssuer: selectedCardIssuer || undefined,
    });
  }, [productWithPt, pricingRules, selectedTerm, selectedCareType, selectedCardIssuer]);

  const extras = useMemo(() => cellExtras(pt, selectedTerm, selectedCareType), [pt, selectedTerm, selectedCareType]);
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

  if (isError) return <StoreQueryError onRetry={handleRetry} />;
  if (!product) return <StoreNotFound />;

  const displayName = activeTypeOption?.typeLabel ? `${product.name} (${activeTypeOption.typeLabel})` : product.name;
  const productForCta = { ...product, name: displayName };
  const selection = { variantId: selectedVariantId, term: selectedTerm, careType: selectedCareType };

  const handleAddToCart = () => {
    addToCart({
      productId: product.id,
      ...selection,
      ...(activeTypeOption ? { typeIndex: selectedTypeIndex, typeLabel: activeTypeOption.typeLabel || undefined } : {}),
    });
    openCart();
  };
  const handleConsult = () => openConsult(ctaPayload("consult", productForCta, selection, quote) as any);
  const handleApply = () => openConsult(ctaPayload("apply", productForCta, selection, quote) as any);

  return (
    <div className="py-4 md:py-8">
      <StoreBreadcrumb items={breadcrumbs} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
        <ProductGallery product={product} selectedVariantId={selectedVariantId} />

        <div className="flex flex-col gap-4">
          <div>
            <p className="text-xs text-muted-foreground font-mono mb-1">{displayModel(product.modelCode || product.model || "")}</p>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-2">{product.name}</h1>
            {badges.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {badges.map((b) => (
                  <span key={b.id} className="px-2 py-0.5 text-xs font-semibold rounded bg-[#c2410c]/10 text-[#c2410c]">{b.text}</span>
                ))}
              </div>
            )}
          </div>

          <ProductPriceBox
            quote={quote}
            selectedCardIssuer={selectedCardIssuer}
            extras={extras}
            termMonths={selectedTerm} careType={selectedCareType} asOf={formatAsOfDate(product?.priceTable?.updatedAt ?? product?.updatedAt)}
          />

          <ProductOptions
            product={product} rules={pricingRules}
            selectedVariantId={selectedVariantId} onSelectVariant={setSelectedVariantId}
            selectedTerm={selectedTerm} onSelectTerm={setSelectedTerm} availableTermsList={terms}
            selectedCareType={selectedCareType} onSelectCareType={setSelectedCareType} availableCareList={careTypes}
            selectedCardIssuer={selectedCardIssuer} onSelectCardIssuer={setSelectedCardIssuer}
            typeOptions={typeOptions} selectedTypeIndex={selectedTypeIndex} onSelectType={setSelectedTypeIndex}
            variantsForColor={variantsForColor}
          />

          <div className="hidden md:flex flex-col gap-2.5 pt-2">
            <div className="flex items-center gap-2">
              <button type="button" onClick={handleAddToCart} className="px-4 py-3 rounded-lg border border-border flex items-center justify-center gap-1.5 text-sm font-semibold hover:bg-muted/40 min-h-[44px]" aria-label={STORE_TEXT.addToCart}>
                <ShoppingBag className="w-5 h-5 text-foreground" />
                <span>{STORE_TEXT.addToCartLabel}</span>
              </button>
              <button type="button" onClick={handleConsult} className="flex-1 py-3 px-4 rounded-lg border border-primary text-primary font-bold text-sm hover:bg-primary/5 min-h-[44px]">
                {STORE_TEXT.btnConsult}
              </button>
              <button type="button" onClick={handleApply} className="flex-1 py-3 px-4 rounded-lg bg-primary text-primary-foreground font-bold text-sm hover:bg-primary/90 shadow-sm min-h-[44px]">
                {STORE_TEXT.btnApply}
              </button>
            </div>
          </div>
        </div>
      </div>

      <ProductTabs product={productWithPt || product} rules={pricingRules} />
      <ProductManuals manuals={product.manuals} />
      <ProductReviews productId={product.id} />
      <ProductCombos productId={product.id} />
      <ProductMobileBottomBar onAddToCart={handleAddToCart} onConsult={handleConsult} onApply={handleApply} />
    </div>
  );
}

export default StoreProductBody;
