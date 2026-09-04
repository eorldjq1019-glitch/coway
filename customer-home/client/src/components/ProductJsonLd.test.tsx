import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildProductJsonLd, ProductJsonLd } from "./ProductJsonLd";

describe("M34e: ProductJsonLd XSS 방어 및 </script> 탈출 차단 검증 (ProductJsonLd.test.tsx)", () => {
  it("</script> 태그가 포함된 악의적인 상품명이 들어와도 원본 </script> 태그가 이스케이프되어 스크립트 탈출 불가", () => {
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

    const renderedHtml = renderToString(<ProductJsonLd products={maliciousProducts} />);

    // 1. 렌더링된 HTML에 </script> 리터럴이 태그 종료용 이외에는 존재하지 않아야 함
    // (application/ld+json 스크립트 블록 내부에서 본문 스크립트 탈출이 차단됨)
    const jsonBody = renderedHtml.replace(/^<script[^>]*>/, "").replace(/<\/script>$/, "");
    expect(jsonBody).not.toContain("</script>");
    expect(jsonBody).toContain("\\u003c/script>");
  });
});
