import type { StoreSeoPageData } from "./storeSeoData.js";

const START_MARKER = "<!--store-root:start-->";
const END_MARKER = "<!--store-root:end-->";

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export function escapeHtml(str: string): string {
  return str.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

function truncate(str: string, max: number): string {
  const clean = str.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : clean.slice(0, max - 1) + "…";
}

function formatJsonLd(obj: any): string {
  return `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c").replace(/>/g, "\\u003e")}</script>`;
}

export function renderStorePage(
  template: string,
  data: StoreSeoPageData,
  options: { siteUrl: string }
): string | null {
  if (!template.includes(START_MARKER) || !template.includes(END_MARKER)) {
    return null;
  }

  const siteUrl = options.siteUrl.replace(/\/+$/, "") || "https://coway.com";
  const title = truncate(data.title, 60);
  const description = truncate(data.description, 155);
  const canonicalUrl = `${siteUrl}${data.canonicalPath.startsWith("/") ? data.canonicalPath : "/" + data.canonicalPath}`;

  let html = template;

  // 1. Title replacement
  const titleTag = `<title>${escapeHtml(title)}</title>`;
  if (/<title\b[^>]*>[\s\S]*?<\/title>/i.test(html)) {
    html = html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, titleTag);
  } else {
    html = html.replace("</head>", `  ${titleTag}\n</head>`);
  }

  // 2. Meta description replacement
  const descTag = `<meta name="description" content="${escapeHtml(description)}">`;
  if (/<meta\s+name=["']description["'][^>]*>/i.test(html)) {
    html = html.replace(/<meta\s+name=["']description["'][^>]*>/i, descTag);
  } else {
    html = html.replace("</head>", `  ${descTag}\n</head>`);
  }

  // 3. Link canonical replacement
  const canonicalTag = `<link rel="canonical" href="${escapeHtml(canonicalUrl)}">`;
  if (/<link\s+rel=["']canonical["'][^>]*>/i.test(html)) {
    html = html.replace(/<link\s+rel=["']canonical["'][^>]*>/i, canonicalTag);
  } else {
    html = html.replace("</head>", `  ${canonicalTag}\n</head>`);
  }

  // 4. Clean existing OG & Twitter meta tags, then insert new ones
  html = html.replace(/<meta\s+property=["']og:[^"']*["'][^>]*>\s*/gi, "");
  html = html.replace(/<meta\s+name=["']twitter:[^"']*["'][^>]*>\s*/gi, "");

  const ogTags = [
    `<meta property="og:title" content="${escapeHtml(title)}">`,
    `<meta property="og:description" content="${escapeHtml(description)}">`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}">`,
    `<meta property="og:type" content="${data.type === "product" ? "product" : "website"}">`,
    ...(data.ogImage ? [`<meta property="og:image" content="${escapeHtml(data.ogImage)}">`] : []),
  ];
  const twitterTags = [
    `<meta name="twitter:card" content="${data.ogImage ? "summary_large_image" : "summary"}">`,
    `<meta name="twitter:title" content="${escapeHtml(title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(description)}">`,
    ...(data.ogImage ? [`<meta name="twitter:image" content="${escapeHtml(data.ogImage)}">`] : []),
  ];
  html = html.replace("</head>", `  ${[...ogTags, ...twitterTags].join("\n  ")}\n</head>`);

  // 5. Remove all existing JSON-LD scripts
  html = html.replace(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>\s*/gi, "");

  // 6. Build new JSON-LD scripts
  const scripts: string[] = [];
  if (data.type === "home") {
    scripts.push(formatJsonLd({ "@context": "https://schema.org", "@type": "Organization", name: "코웨이 공식대리점", url: siteUrl }));
    scripts.push(formatJsonLd({ "@context": "https://schema.org", "@type": "WebSite", name: title, url: siteUrl, description }));
    scripts.push(formatJsonLd({
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "주요 카테고리",
      itemListElement: data.categories.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, url: `${siteUrl}${c.path}` })),
    }));
  } else if (data.type === "category") {
    const crumbs = [{ "@type": "ListItem", position: 1, name: "홈", item: `${siteUrl}/` }];
    if (data.category?.parent) {
      crumbs.push({ "@type": "ListItem", position: 2, name: data.category.parent.name, item: `${siteUrl}/c/${data.category.parent.slug}` });
    }
    crumbs.push({ "@type": "ListItem", position: crumbs.length + 1, name: data.category?.name || title, item: canonicalUrl });
    scripts.push(formatJsonLd({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs }));
    scripts.push(formatJsonLd({
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `${data.category?.name || "카테고리"} 제품 목록`,
      itemListElement: (data.products || []).map((p, idx) => ({ "@type": "ListItem", position: idx + 1, name: p.name, url: `${siteUrl}${p.path}` })),
    }));
  } else if (data.type === "product" && data.product) {
    const crumbs = [
      { "@type": "ListItem", position: 1, name: "홈", item: `${siteUrl}/` },
      ...(data.product.category ? [{ "@type": "ListItem", position: 2, name: data.product.category, item: `${siteUrl}/` }] : []),
      { "@type": "ListItem", position: data.product.category ? 3 : 2, name: data.product.name, item: canonicalUrl },
    ];
    scripts.push(formatJsonLd({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs }));
    const productJson: any = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: data.product.name,
      description,
      ...(data.product.model ? { model: data.product.model } : {}),
      ...(data.product.category ? { category: data.product.category } : {}),
      ...(data.product.image ? { image: [data.product.image] } : {}),
    };
    if (data.product.lowestMonthlyFee !== null && data.product.lowestMonthlyFee !== undefined) {
      productJson.offers = {
        "@type": "AggregateOffer",
        priceCurrency: "KRW",
        lowPrice: data.product.lowestMonthlyFee,
        description: "월 렌탈료",
      };
    }
    scripts.push(formatJsonLd(productJson));
    const terms = data.product.terms.length > 0 ? `${data.product.terms.join(", ")}개월` : "36개월, 60개월 등";
    const care = data.product.careTypes.length > 0 ? data.product.careTypes.join(", ") : "방문관리, 자가관리";
    scripts.push(formatJsonLd({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        { "@type": "Question", name: "약정 기간은 어떻게 되나요?", acceptedAnswer: { "@type": "Answer", text: `의무 약정 기간은 ${terms} 중 선택 가능하며 약정 기간에 따라 월 렌탈료가 달라집니다.` } },
        { "@type": "Question", name: "관리 방식은 어떻게 선택하나요?", acceptedAnswer: { "@type": "Answer", text: `선택 가능한 관리 방식은 ${care} 방식이 있습니다.` } },
        { "@type": "Question", name: "초기 설치비와 등록비가 있나요?", acceptedAnswer: { "@type": "Answer", text: "초기 등록비 및 기본 설치비는 프로모션 혜택에 따라 면제될 수 있으며 상세 상담 시 안내해 드립니다." } },
      ],
    }));
  } else {
    scripts.push(formatJsonLd({ "@context": "https://schema.org", "@type": "WebPage", name: title, url: canonicalUrl, description }));
  }
  html = html.replace("</head>", `  ${scripts.join("\n  ")}\n</head>`);

  // 7. Body replacement between store-root markers
  let body = "";
  if (data.type === "product" && data.product) {
    const p = data.product;
    const price = p.lowestMonthlyFee !== null
      ? `<p class="seo-price">월 렌탈료 ${p.lowestMonthlyFee.toLocaleString("ko-KR")}원부터(약정·관리 방식에 따라 다름)</p>`
      : `<p class="seo-price">월 렌탈료는 약정·관리 방식에 따라 다릅니다.</p>`;
    const specs = p.specsTable.length > 0
      ? `<table class="seo-specs"><thead><tr><th>항목</th><th>내용</th></tr></thead><tbody>${p.specsTable.map(s => `<tr><td>${escapeHtml(s.label)}</td><td>${escapeHtml(s.value)}</td></tr>`).join("")}</tbody></table>`
      : "";
    body = `<h1>${escapeHtml(p.name)}</h1><p class="seo-desc">${escapeHtml(description)}</p>${price}${specs}`;
  } else if (data.type === "category" && data.category) {
    const prods = (data.products || []).map(p => `<li><a href="${escapeHtml(p.path)}">${escapeHtml(p.name)}</a></li>`).join("");
    body = `<h1>${escapeHtml(data.category.name)}</h1><p class="seo-desc">${escapeHtml(description)}</p><div class="seo-products"><ul>${prods}</ul></div>`;
  } else if (data.type === "benefits") {
    const list = (data.banners || []).map(b => `<li>${escapeHtml(b.title)}</li>`).join("");
    body = `<h1>이달의 혜택 및 사은품 안내</h1><p class="seo-desc">${escapeHtml(description)}</p><ul>${list}</ul>`;
  } else if (data.type === "reviews") {
    const list = (data.reviews || []).map(r => `<li>${escapeHtml(r.content || "")}</li>`).join("");
    body = `<h1>고객 생생 후기</h1><p class="seo-desc">${escapeHtml(description)}</p><ul>${list}</ul>`;
  } else {
    const list = (data.products || []).map(p => `<li><a href="${escapeHtml(p.path)}">${escapeHtml(p.name)}</a></li>`).join("");
    body = `<h1>코웨이 공식대리점 온라인 쇼룸</h1><p class="seo-desc">${escapeHtml(description)}</p><div class="seo-products"><ul>${list}</ul></div>`;
  }

  const catNav = `<nav class="seo-categories"><h2>카테고리</h2><ul>${data.categories.map(c => `<li><a href="${escapeHtml(c.path)}">${escapeHtml(c.name)}</a></li>`).join("")}</ul></nav>`;
  const replacement = `${START_MARKER}<section class="seo-shell">${body}${catNav}</section>${END_MARKER}`;

  const markerRegex = new RegExp(`${START_MARKER}[\\s\\S]*?${END_MARKER}`);
  return html.replace(markerRegex, replacement);
}

export function renderFallbackPage(template: string, opts: { notFound: boolean }): string {
  let html = template
    .replace(/<link\s+[^>]*rel=["']canonical["'][^>]*>\s*/gi, "")
    .replace(/<meta\s+[^>]*property=["']og:url["'][^>]*>\s*/gi, "");

  if (!opts.notFound || !/<\/head>/i.test(html)) {
    return html;
  }

  const notFoundTitle = "<title>페이지를 찾을 수 없습니다 | 코웨이</title>";
  if (/<title\b[^>]*>[\s\S]*?<\/title>/i.test(html)) {
    html = html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, notFoundTitle);
  } else {
    html = html.replace(/<\/head>/i, `  ${notFoundTitle}\n</head>`);
  }

  html = html.replace(/<meta\s+[^>]*name=["']robots["'][^>]*>\s*/gi, "");
  return html.replace(/<\/head>/i, '  <meta name="robots" content="noindex">\n</head>');
}
