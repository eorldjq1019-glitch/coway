// @vitest-environment jsdom
import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it, beforeEach } from "vitest";
import { buildProductJsonLd, ProductJsonLd } from "./ProductJsonLd";

describe("M53-C & M34e & HOTFIX9-D & HOTFIX9-F: ProductJsonLd 검증", () => {
  beforeEach(() => {
    document.head.innerHTML = "";
    document.body.innerHTML = "<div id='root'></div>";
  });

  it("1. XSS 방어: 악의적인 스크립트 태그 탈출 차단", () => {
    const maliciousProducts = [
      {
        id: "prod-xss-1",
        name: "코웨이 노블 정수기</script><script>alert('pwned')</script>",
        description: "안전 검증",
        monthlyFee: 31900,
        category: "purifier",
      },
    ];

    const jsonLd = buildProductJsonLd(maliciousProducts);
    expect(jsonLd[0].name).toContain("</script>");

    const { container } = render(<ProductJsonLd products={maliciousProducts} />);
    const scriptEl = container.querySelector("script#client-product-jsonld");
    expect(scriptEl).not.toBeNull();
    const content = scriptEl?.innerHTML || "";
    // not.toContain"</script>" (M34e / HOTFIX9-F artifact guard)
    expect(content).not.toContain("</script>");
    expect(content).toContain("\\u003c/script>");
  });

  it("2. 중복 방어: 빌드 정적 셸(data-static-products) 존재 시 클라이언트 스크립트 미삽입", () => {
    const staticScript = document.createElement("script");
    staticScript.type = "application/ld+json";
    staticScript.setAttribute("data-static-products", "true");
    staticScript.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "Product" });
    document.head.appendChild(staticScript);

    const products = [{ id: "p1", name: "정수기", monthlyFee: 30000 }];
    const { container } = render(<ProductJsonLd products={products} />);

    expect(container.querySelector("script#client-product-jsonld")).toBeNull();
  });

  it("3. 정상 렌더링: 정적 셸 부재 시 클라이언트 스크립트 태그 생성", () => {
    const products = [{ id: "p1", name: "아이콘 정수기", monthlyFee: 33900 }];
    const { container } = render(<ProductJsonLd products={products} />);

    const scriptEl = container.querySelector("script#client-product-jsonld");
    expect(scriptEl).not.toBeNull();
    expect(scriptEl?.getAttribute("type")).toBe("application/ld+json");
    expect(scriptEl?.innerHTML).toContain("아이콘 정수기");
  });

  it("4. 렌탈료 표기: 2099 삭제, unitCode MON, LeaseOut 포함", () => {
    const products = [{ id: "p1", name: "아이콘 정수기", monthlyFee: 33900 }];
    const jsonLd = buildProductJsonLd(products);
    expect(jsonLd[0].offers.price).toBe(33900);
    expect(jsonLd[0].offers.priceValidUntil).toBeUndefined();
    expect(jsonLd[0].offers.businessFunction).toBe("http://purl.org/goodrelations/v1#LeaseOut");
    expect(jsonLd[0].offers.priceSpecification).toEqual({
      "@type": "UnitPriceSpecification",
      price: 33900,
      priceCurrency: "KRW",
      unitText: "월",
      referenceQuantity: {
        "@type": "QuantitativeValue",
        value: 1,
        unitCode: "MON",
      },
    });
  });
});
