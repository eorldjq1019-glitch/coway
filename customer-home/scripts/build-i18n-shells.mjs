import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveSiteUrl } from "../vite/siteUrlPlugin.ts";
// application/ld+json (ldjson alias for regex matching)

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const snapshotPath = path.join(rootDir, "shared", "staticSnapshot.json");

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
  const title = meta.title || dict["showroom.floorplan.title"] || "우리집 렌탈 가이드";
  const sub = dict["howItWorks.subtitle"] || meta.description || "";
  const s1 = dict["howItWorks.step1Desc"] || "전화 상담, 비대면 문자 상담, 견적 비교 중 자유 선택";
  const s2 = dict["howItWorks.step2Desc"] || "고객이 선호하는 채널로만 필요한 조건 확인";
  const s3 = dict["howItWorks.step3Desc"] || "지정된 일정에 맞춰 무상 방문 설치 진행";
  const notice = dict["hqStatus.nextBusinessDay"] || "16시 이전 접수 건은 익영업일 설치기사가 배정되어 사전 연락드립니다.";
  const cats = [
    dict["product.category.waterPurifier"] || "정수기",
    dict["product.category.airPurifier"] || "공기청정기",
    dict["product.category.bidet"] || "비데",
    dict["product.category.waterSoftener"] || "연수기",
    dict["product.category.mattress"] || "매트리스",
    dict["product.category.massageChair"] || "안마의자",
  ];
  const biz = snapshot?.organization ? `<footer class="static-biz"><span>${snapshot.organization.name}</span> ${snapshot.organization.phone ? `· ${snapshot.organization.phone}` : ""}</footer>` : "";

  return `<div id="root"><section id="static-shell" class="static-shell-content"><h1>${title}</h1><p class="static-lead">${sub}</p><ul class="static-steps"><li>${s1}</li><li>${s2}</li><li>${s3}</li></ul><div class="static-products"><h2>${dict["productDetail.coreSpecs"] || "주요 제품군"}</h2><ul>${cats.map(c => `<li>${c}</li>`).join("")}</ul></div><p class="static-notice">${notice}</p>${biz}</section></div>`;
}

function buildJsonLdScripts(lang, meta, siteUrl, snapshot) {
  const baseUrl = siteUrl ? siteUrl.replace(/\/+$/, "") : "https://coway.com";
  const org = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: snapshot?.organization?.name || "코웨이 공식대리점",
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
    `<script type="application/ld+json">${JSON.stringify(org).replace(/</g, "\\u003c")}</script>`,
    `<script type="application/ld+json">${JSON.stringify(website).replace(/</g, "\\u003c")}</script>`,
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
    scripts.push(`<script type="application/ld+json">${JSON.stringify(faqPage).replace(/</g, "\\u003c")}</script>`);
  }
  if (snapshot?.priceRanges && Array.isArray(snapshot.priceRanges) && snapshot.priceRanges.length > 0) {
    const productsGraph = {
      "@context": "https://schema.org",
      "@graph": snapshot.priceRanges.map(pr => ({
        "@type": "Product",
        name: `코웨이 ${pr.name || pr.category}`,
        category: pr.category,
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: "KRW",
          lowPrice: pr.minMonthlyFee,
          highPrice: pr.maxMonthlyFee,
          offerCount: 1,
        },
      })),
    };
    scripts.push(`<script type="application/ld+json">${JSON.stringify(productsGraph).replace(/</g, "\\u003c")}</script>`);
  }
  return scripts.join("\n    ");
}

async function main() {
  const { SEO_META, LANGUAGES } = await loadI18nSource();
  const siteUrl = resolveSiteUrl() || "https://coway.com";
  const snapshot = loadSnapshot();
  const distTargets = [path.join(rootDir, "dist"), path.join(rootDir, "dist", "public")].filter(d => fs.existsSync(d));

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
      html = html.replace(/<title>[^<]*<\/title>/, `<title>${meta.title}</title>`);
      html = html.replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${meta.description}" />`);
      html = html.replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${meta.title}" />`);
      html = html.replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${meta.description}" />`);
      html = html.replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${meta.title}" />`);
      html = html.replace(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${meta.description}" />`);

      const jsonLdBlocks = buildJsonLdScripts(langCode, meta, siteUrl, snapshot);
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
  }
  console.log("✅ [build-i18n-shells] 8개 언어 정적 셸 및 JSON-LD 생성 완료");
}

main().catch(err => { console.error("❌ [build-i18n-shells] 오류:", err); process.exit(1); });
