import type { Guide } from "../../shared/guides/index.js";
import { getPublishedGuides } from "../../shared/guides/index.js";
import { guideMarkdownToHtml, escapeHtml } from "../../shared/guideMarkdown.js";
import { STORE_GUIDE_LIST_TITLE, storeGuideTitle } from "../../shared/storeTitles.js";

const START_MARKER = "<!--store-root:start-->";
const END_MARKER = "<!--store-root:end-->";

function formatJsonLd(obj: unknown): string {
  return `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c").replace(/>/g, "\\u003e")}</script>`;
}

function injectHeadTags(
  template: string,
  meta: {
    title: string;
    description: string;
    canonical: string;
    ogType: string;
    jsonLd: unknown[];
  }
): string {
  let html = template;
  const titleTag = `<title>${escapeHtml(meta.title)}</title>`;
  if (/<title\b[^>]*>[\s\S]*?<\/title>/i.test(html)) {
    html = html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, titleTag);
  } else {
    html = html.replace(/<\/head>/i, `  ${titleTag}\n</head>`);
  }

  html = html
    .replace(/<link\s+[^>]*rel=["']canonical["'][^>]*>\s*/gi, "")
    .replace(/<meta\s+[^>]*name=["']description["'][^>]*>\s*/gi, "")
    .replace(/<meta\s+[^>]*property=["']og:[^"']*["'][^>]*>\s*/gi, "")
    .replace(/<meta\s+[^>]*name=["']robots["'][^>]*>\s*/gi, "");

  const headElements = [
    `  <meta name="description" content="${escapeHtml(meta.description)}">`,
    `  <link rel="canonical" href="${escapeHtml(meta.canonical)}">`,
    `  <meta property="og:title" content="${escapeHtml(meta.title)}">`,
    `  <meta property="og:description" content="${escapeHtml(meta.description)}">`,
    `  <meta property="og:url" content="${escapeHtml(meta.canonical)}">`,
    `  <meta property="og:type" content="${escapeHtml(meta.ogType)}">`,
    ...meta.jsonLd.map((ld) => `  ${formatJsonLd(ld)}`),
  ].join("\n");

  return html.replace(/<\/head>/i, `${headElements}\n</head>`);
}

function injectBody(template: string, bodyContent: string): string | null {
  if (!template.includes(START_MARKER) || !template.includes(END_MARKER)) {
    return null;
  }
  const markerRegex = new RegExp(`${START_MARKER}[\\s\\S]*?${END_MARKER}`);
  return template.replace(markerRegex, `${START_MARKER}${bodyContent}${END_MARKER}`);
}

export function renderGuideList(template: string, siteUrl: string): string | null {
  const base = siteUrl.replace(/\/+$/, "") || "https://coway.cowaygoodlife.kr";
  const guides = getPublishedGuides();
  const desc = "코웨이 환경가전 렌탈 및 구매 가이드, 정기 관리 혜택 및 자주 묻는 질문을 확인하세요.";

  const items = guides
    .map(
      (g) =>
        `<li><a href="/guide/${escapeHtml(g.slug)}"><h2>${escapeHtml(g.title)}</h2><p>${escapeHtml(g.description)}</p></a></li>`
    )
    .join("");

  const body = `<section class="seo-shell guide-list-shell"><h1>렌탈 안내</h1><p class="seo-desc">${escapeHtml(desc)}</p><ul class="guide-items">${items}</ul></section>`;
  const withBody = injectBody(template, body);
  if (withBody === null) return null;

  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "홈", item: `${base}/` },
      { "@type": "ListItem", position: 2, name: "안내", item: `${base}/guide` },
    ],
  };

  return injectHeadTags(withBody, {
    title: STORE_GUIDE_LIST_TITLE,
    description: desc,
    canonical: `${base}/guide`,
    ogType: "website",
    jsonLd: [breadcrumbs],
  });
}

export function renderGuidePage(template: string, guide: Guide, siteUrl: string): string | null {
  const base = siteUrl.replace(/\/+$/, "") || "https://coway.cowaygoodlife.kr";

  const metaHtml = `<div class="guide-meta"><span>작성: ${escapeHtml(guide.author)}</span> | <span>검수: ${escapeHtml(guide.reviewer)}</span> | <time datetime="${escapeHtml(guide.publishedAt)}">작성일: ${escapeHtml(guide.publishedAt)}</time> | <time datetime="${escapeHtml(guide.updatedAt)}">수정일: ${escapeHtml(guide.updatedAt)}</time></div>`;
  const bodyHtml = `<div class="guide-body">${guideMarkdownToHtml(guide.bodyMd)}</div>`;

  const faqItems = (guide.faq || [])
    .map((f) => `<dt>${escapeHtml(f.q)}</dt><dd>${escapeHtml(f.a)}</dd>`)
    .join("");
  const faqSection = faqItems ? `<section class="guide-faq"><h2>자주 묻는 질문</h2><dl>${faqItems}</dl></section>` : "";

  const sourceItems = (guide.sources || [])
    .map((s) => {
      const isHttps = typeof s.url === "string" && s.url.startsWith("https://");
      return isHttps
        ? `<li><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.label)}</a></li>`
        : `<li>${escapeHtml(s.label)}</li>`;
    })
    .join("");
  const sourcesSection = sourceItems ? `<section class="guide-sources"><h2>참고자료 및 출처</h2><ul>${sourceItems}</ul></section>` : "";

  const catLinks = (guide.relatedCategorySlugs || [])
    .map((s) => `<a href="/c/${escapeHtml(s)}">카테고리 안내</a>`)
    .join("");
  const prodLinks = (guide.relatedProductIds || [])
    .map((id) => `<a href="/product/${escapeHtml(id)}">관련 제품</a>`)
    .join("");
  const navSection = catLinks || prodLinks ? `<nav class="guide-related">${catLinks}${prodLinks}</nav>` : "";
  const ctaSection = `<div class="guide-cta"><a href="/#consult">맞춤 렌탈 상담 신청</a></div>`;

  const article = `<article class="seo-shell guide-article"><h1>${escapeHtml(guide.title)}</h1>${metaHtml}${bodyHtml}${faqSection}${sourcesSection}${navSection}${ctaSection}</article>`;
  const withBody = injectBody(template, article);
  if (withBody === null) return null;

  const jsonLd: unknown[] = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: guide.title,
      description: guide.description,
      datePublished: guide.publishedAt,
      dateModified: guide.updatedAt,
      author: { "@type": "Organization", name: "코웨이 공식대리점", url: base },
      publisher: { "@type": "Organization", name: "코웨이 공식대리점", url: base },
      mainEntityOfPage: `${base}/guide/${guide.slug}`,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "홈", item: `${base}/` },
        { "@type": "ListItem", position: 2, name: "안내", item: `${base}/guide` },
        { "@type": "ListItem", position: 3, name: guide.title, item: `${base}/guide/${guide.slug}` },
      ],
    },
  ];

  if (guide.faq && guide.faq.length > 0) {
    jsonLd.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: guide.faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    });
  }

  return injectHeadTags(withBody, {
    title: storeGuideTitle(guide.title),
    description: guide.description,
    canonical: `${base}/guide/${guide.slug}`,
    ogType: "article",
    jsonLd,
  });
}
