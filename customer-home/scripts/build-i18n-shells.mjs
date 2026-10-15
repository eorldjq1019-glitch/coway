import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveSiteUrl } from "../vite/siteUrlPlugin.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const snapshotPath = path.join(rootDir, "shared", "staticSnapshot.json");

export function escapeHtml(str) {
  if (typeof str !== "string") return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function loadSnapshot() {
  if (fs.existsSync(snapshotPath)) {
    try { return JSON.parse(fs.readFileSync(snapshotPath, "utf8")); }
    catch { return null; }
  }
  return null;
}

function loadLocaleDict(lang) {
  const p = path.join(rootDir, "client", "src", "locales", `${lang}.json`);
  if (fs.existsSync(p)) {
    try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return {}; }
  }
  return {};
}

async function loadI18nSource() {
  const seoMetaPath = path.join(rootDir, "client", "src", "lib", "i18n", "seoMeta.ts");
  const languagesPath = path.join(rootDir, "client", "src", "lib", "i18n", "languages.ts");
  const seoCode = fs.readFileSync(seoMetaPath, "utf8");
  const langCode = fs.readFileSync(languagesPath, "utf8");
  const metaMatch = seoCode.match(/export const SEO_META:\s*Record<LanguageCode,\s*SeoMetaItem>\s*=\s*(\{[\s\S]*?\});/);
  const langMatch = langCode.match(/export const LANGUAGES:\s*LanguageConfig\[\]\s*=\s*(\[[\s\S]*?\]);/);
  if (!metaMatch || !langMatch) throw new Error("SEO_META or LANGUAGES parse failed.");
  return { SEO_META: eval(`(${metaMatch[1]})`), LANGUAGES: eval(`(${langMatch[1]})`) };
}

function buildStaticShellHtml(lang, meta, dict, snapshot) {
  const title = escapeHtml(meta.title || dict["showroom.floorplan.title"] || "");
  const sub = escapeHtml(dict["howItWorks.subtitle"] || meta.description || "");
  const s1 = escapeHtml(dict["howItWorks.step1Desc"] || "");
  const s2 = escapeHtml(dict["howItWorks.step2Desc"] || "");
  const s3 = escapeHtml(dict["howItWorks.step3Desc"] || "");
  const notice = escapeHtml(dict["hqStatus.nextBusinessDay"] || "");
  const cats = [dict["product.category.waterPurifier"], dict["product.category.airPurifier"], dict["product.category.bidet"], dict["product.category.waterSoftener"], dict["product.category.mattress"], dict["product.category.massageChair"]].filter(Boolean).map(c => escapeHtml(c));

  const orgName = snapshot?.organization?.name ? escapeHtml(snapshot.organization.name) : "";
  const orgPhone = snapshot?.organization?.phone ? escapeHtml(snapshot.organization.phone) : "";
  const biz = orgName ? `<footer class="static-biz"><span>${orgName}</span>${orgPhone ? ` · ${orgPhone}` : ""}</footer>` : "";
  const steps = lang === "ko" ? "" : `<ul class="static-steps"><li>${s1}</li><li>${s2}</li><li>${s3}</li></ul>`;

  return `<div id="root"><!--store-root:start--><section id="static-shell" class="static-shell-content"><h1>${title}</h1><p class="static-lead">${sub}</p>${steps}<div class="static-products"><h2>${escapeHtml(dict["productDetail.coreSpecs"] || "")}</h2><ul>${cats.map(c => `<li>${c}</li>`).join("")}</ul></div><p class="static-notice">${notice}</p>${biz}</section><!--store-root:end--></div>`;
}

function buildJsonLdScripts(lang, meta, siteUrl, snapshot, dict) {
  const baseUrl = siteUrl ? siteUrl.replace(/\/+$/, "") : "https://coway.com";
  const orgName = snapshot?.organization?.name || dict["footer.company"] || "Coway";
  const org = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: orgName,
    url: baseUrl,
    ...(snapshot?.organization?.phone ? { telephone: snapshot.organization.phone } : {}),
    ...(snapshot?.organization?.address ? { address: snapshot.organization.address } : {}),
  };
  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: meta.title,
    url: baseUrl,
    description: meta.description,
  };
  const scripts = [
    `<script type="application/ld+json" data-seo="static">${JSON.stringify(org).replace(/</g, "\\u003c")}</script>`,
    `<script type="application/ld+json" data-seo="static">${JSON.stringify(website).replace(/</g, "\\u003c")}</script>`,
  ];
  if (snapshot?.faq && Array.isArray(snapshot.faq) && snapshot.faq.length > 0) {
    const faqPage = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: snapshot.faq.map(f => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: { "@type": "Answer", text: f.answer },
      })),
    };
    scripts.push(`<script type="application/ld+json" data-seo="static">${JSON.stringify(faqPage).replace(/</g, "\\u003c")}</script>`);
  }
  if (snapshot?.priceRanges && Array.isArray(snapshot.priceRanges) && snapshot.priceRanges.length > 0) {
    const productsGraph = {
      "@context": "https://schema.org",
      "@graph": snapshot.priceRanges.map(pr => {
        const priceSpecification = [];
        if (pr.registrationFee !== undefined && pr.registrationFee !== null) {
          priceSpecification.push({ "@type": "UnitPriceSpecification", name: "등록비", price: pr.registrationFee, priceCurrency: "KRW" });
        }
        if (pr.installFee !== undefined && pr.installFee !== null) {
          priceSpecification.push({ "@type": "UnitPriceSpecification", name: "설치비", price: pr.installFee, priceCurrency: "KRW" });
        }
        return {
          "@type": "Product",
          name: pr.name || pr.category,
          category: pr.category,
          offers: {
            "@type": "AggregateOffer",
            priceCurrency: "KRW",
            lowPrice: pr.minMonthlyFee,
            highPrice: pr.maxMonthlyFee,
            offerCount: 1,
            ...(priceSpecification.length > 0 ? { priceSpecification } : {}),
          },
        };
      }),
    };
    scripts.push(`<script type="application/ld+json" data-static-products="true">${JSON.stringify(productsGraph).replace(/</g, "\\u003c")}</script>`);
  }
  return scripts.join("\n    ");
}

export async function buildI18nShells(options = {}) {
  const baseDir = options.rootDir || rootDir;
  const { SEO_META, LANGUAGES } = await loadI18nSource();
  const siteUrl = resolveSiteUrl() || "https://coway.com";
  const snapshot = options.snapshot !== undefined ? options.snapshot : loadSnapshot();
  const distTargets = [path.join(baseDir, "dist"), path.join(baseDir, "dist", "public")].filter(d => fs.existsSync(d));

  for (const distDir of distTargets) {
    const indexPath = path.join(distDir, "index.html");
    if (!fs.existsSync(indexPath)) continue;
    const baseHtml = fs.readFileSync(indexPath, "utf8");

    for (const langConfig of LANGUAGES) {
      const langCode = langConfig.code;
      const meta = SEO_META[langCode] || SEO_META.ko;
      const dict = loadLocaleDict(langCode);
      let html = baseHtml;

      html = html.replace(/<html lang="[^"]*">/, `<html lang="${langCode}">`);
      html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(meta.title)}</title>`);
      html = html.replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${escapeHtml(meta.description)}" />`);
      html = html.replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${escapeHtml(meta.title)}" />`);
      html = html.replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${escapeHtml(meta.description)}" />`);
      html = html.replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`);
      html = html.replace(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`);

      const jsonLdBlocks = buildJsonLdScripts(langCode, meta, siteUrl, snapshot, dict);
      html = html.replace(/<\/head>/, `  ${jsonLdBlocks}\n  </head>`);

      const shellBody = buildStaticShellHtml(langCode, meta, dict, snapshot);
      html = html.replace(/<div id="root"><\/div>/, shellBody);

      const targetDir = path.join(distDir, langCode);
      if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(targetDir, "index.html"), html, "utf8");

      if (langCode === "ko") {
        fs.writeFileSync(path.join(distDir, "index.html"), html, "utf8");
      }
    }

    const koDict = loadLocaleDict("ko");
    const promoTitle = koDict["promo.docTitle"] || "";
    const heroRaw = koDict["promo.hero.title"] || "";
    const promoDesc = heroRaw ? `${heroRaw.replace(/\n/g, " ")} — 코웨이 공식대리점 상담 신청` : "";
    const cleanSite = (siteUrl || "https://coway.cowaygoodlife.kr").replace(/\/+$/, "");
    const promoUrl = `${cleanSite}/promo`;

    let promoHtml = baseHtml;
    if (promoTitle) {
      promoHtml = promoHtml.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(promoTitle)}</title>`).replace(/<meta property="og:title" content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${escapeHtml(promoTitle)}" />`).replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/, `<meta name="twitter:title" content="${escapeHtml(promoTitle)}" />`);
    }
    if (promoDesc) {
      promoHtml = promoHtml.replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${escapeHtml(promoDesc)}" />`).replace(/<meta property="og:description" content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${escapeHtml(promoDesc)}" />`).replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/, `<meta name="twitter:description" content="${escapeHtml(promoDesc)}" />`);
    }
    promoHtml = promoHtml.replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${escapeHtml(promoUrl)}" />`);
    promoHtml = promoHtml.replace(/<meta property="og:url" content="[^"]*"\s*\/?>/, `<meta property="og:url" content="${escapeHtml(promoUrl)}" />`);

    const promoDir = path.join(distDir, "promo");
    if (!fs.existsSync(promoDir)) fs.mkdirSync(promoDir, { recursive: true });
    fs.writeFileSync(path.join(promoDir, "index.html"), promoHtml, "utf8");
  }
}

if (process.argv[1] && process.argv[1].endsWith("build-i18n-shells.mjs")) {
  buildI18nShells().catch(err => { console.error("build-i18n-shells error:", err); process.exit(1); });
}
