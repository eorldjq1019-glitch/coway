import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, beforeEach } from "vitest";
import { buildProductJsonLd, ProductJsonLd } from "./ProductJsonLd";

describe("M53-C & M34e & HOTFIX8-D: ProductJsonLd 컴포넌트 렌더링 및 중복 방지 검증", () => {
  beforeEach(() => {
    (globalThis as any).document = {
      querySelector: () => null,
    };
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

    const html = renderToString(<ProductJsonLd products={maliciousProducts} />);
    expect(html).toContain('id="client-product-jsonld"');
    expect(html).not.toContain("</script><script>");
    expect(html).toContain("\\u003c/script>");
  });

  it("2. 중복 방어: 빌드 정적 셸(data-static-products) 존재 시 클라이언트 스크립트 미삽입", () => {
    (globalThis as any).document = {
      querySelector: (selector: string) =>
        selector.includes('data-static-products="true"') ? {} : null,
    };

    const products = [{ id: "p1", name: "정수기", monthlyFee: 30000 }];
    const html = renderToString(<ProductJsonLd products={products} />);

    expect(html).toBe("");
  });

  it("3. 정상 렌더링: 정적 셸 부재 시 클라이언트 스크립트 태그 생성", () => {
    const products = [{ id: "p1", name: "아이콘 정수기", monthlyFee: 33900 }];
    const html = renderToString(<ProductJsonLd products={products} />);

    expect(html).toContain('id="client-product-jsonld"');
    expect(html).toContain('type="application/ld+json"');
    expect(html).toContain("아이콘 정수기");
  });
});
