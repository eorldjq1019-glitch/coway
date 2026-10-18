import { listCategoryTree } from "../db/storeCategories.js";
import { productsRouter } from "../routers/products.js";
import { getPublishedGuides } from "../../shared/guides/index.js";

function formatUrlXml(loc: string, lastmod?: string, changefreq: string = "weekly", priority: string = "0.8"): string {
  const lastmodTag = lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : "";
  return `  <url>\n    <loc>${loc}</loc>${lastmodTag}\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
}

export async function generateStoreSitemap(siteUrl: string): Promise<string> {
  const base = siteUrl.replace(/\/+$/, "") || "https://coway.cowaygoodlife.kr";

  const staticUrls = [
    formatUrlXml(`${base}/`, undefined, "daily", "1.0"),
    formatUrlXml(`${base}/benefits`, undefined, "weekly", "0.8"),
    formatUrlXml(`${base}/reviews`, undefined, "daily", "0.8"),
  ];

  const publishedGuides = getPublishedGuides();
  const guideUrls: string[] = [];
  if (publishedGuides.length > 0) {
    guideUrls.push(formatUrlXml(`${base}/guide`, undefined, "weekly", "0.8"));
    for (const g of publishedGuides) {
      guideUrls.push(formatUrlXml(`${base}/guide/${g.slug}`, g.updatedAt, "weekly", "0.8"));
    }
  }

  const tree = await listCategoryTree({ includeHidden: false });
  const categoryUrls: string[] = [];
  for (const root of tree) {
    if (root.visible !== false) {
      categoryUrls.push(formatUrlXml(`${base}/c/${root.slug}`, undefined, "weekly", "0.8"));
      for (const child of root.children || []) {
        if (child.visible !== false) {
          categoryUrls.push(formatUrlXml(`${base}/c/${child.slug}`, undefined, "weekly", "0.7"));
        }
      }
    }
  }

  const published = await productsRouter.createCaller({} as any).published();
  const productUrls = published.map((p: any) => {
    let lastmod: string | undefined = undefined;
    if (p.updatedAt) {
      try {
        const d = new Date(p.updatedAt);
        if (!isNaN(d.getTime())) lastmod = d.toISOString();
      } catch {
        lastmod = undefined;
      }
    }
    return formatUrlXml(`${base}/product/${p.id}`, lastmod, "weekly", "0.9");
  });

  const allUrls = [...staticUrls, ...guideUrls, ...categoryUrls, ...productUrls];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${allUrls.join("\n")}\n</urlset>\n`;
}
