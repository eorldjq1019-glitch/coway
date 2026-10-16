import React from "react";
import { minMonthlyFee } from "../../../../shared/rentalQuote";

export function buildProductJsonLd(products: any[]): Record<string, any>[] {
  if (!products || !Array.isArray(products)) return [];

  return products
    .filter((p) => p && p.status !== "discontinued")
    .map((p) => {
      // 품절 여부: variants 전건이 soldout이면 OutOfStock
      const isSoldOut =
        p.variants && p.variants.length > 0 && p.variants.every((v: any) => v.status === "soldout");

      // 일반 채널 기준 표시 최저가 (특판가 제외)
      const minFee = p.priceTable ? minMonthlyFee(p.priceTable) : p.monthlyFee || 0;

      return {
        "@context": "https://schema.org",
        "@type": "Product",
        name: p.name,
        image: p.image || undefined,
        description: p.description || p.specs?.join(", ") || `${p.name} 코웨이 공식 렌탈`,
        category: p.category,
        sku: p.id,
        offers: {
          "@type": "Offer",
          price: minFee,
          priceCurrency: "KRW",
          availability: isSoldOut ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
          itemCondition: "https://schema.org/NewCondition",
          businessFunction: "http://purl.org/goodrelations/v1#LeaseOut",
          description: "월 렌탈료 기준(약정·관리 방식에 따라 다름)",
          priceSpecification: {
            "@type": "UnitPriceSpecification",
            price: minFee,
            priceCurrency: "KRW",
            unitText: "월",
            referenceQuantity: {
              "@type": "QuantitativeValue",
              value: 1,
              unitCode: "MON",
            },
          },
        },
      };
    });
}

export function ProductJsonLd({ products }: { products: any[] }) {
  if (typeof document !== "undefined" && document.querySelector('script[type="application/ld+json"][data-static-products="true"]')) {
    return null;
  }
  const jsonLdData = buildProductJsonLd(products);
  if (!jsonLdData || jsonLdData.length === 0) return null;

  return (
    <script
      id="client-product-jsonld"
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdData).replace(/</g, "\\u003c") }}
    />
  );
}
export default ProductJsonLd;
