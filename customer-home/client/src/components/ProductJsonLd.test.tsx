// @ts-ignore
import { JSDOM } from "../../../../partners-recruiting/node_modules/jsdom/lib/api.js";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
Object.defineProperty(dom.window.document, "oninput", { value: () => {}, configurable: true });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
["HTMLElement", "HTMLInputElement", "Element", "Node", "Event", "CustomEvent", "MouseEvent", "KeyboardEvent"]
  .forEach((k) => { (globalThis as any)[k] = (dom.window as any)[k]; });

import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it, beforeEach } from "vitest";
import { buildProductJsonLd, ProductJsonLd } from "./home/ProductJsonLd";

describe("M53-C & M34e: ProductJsonLd 컴포넌트 렌더링 및 중복 방지 검증", () => {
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
});
