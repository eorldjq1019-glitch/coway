import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
import { resolveSiteUrl } from "../vite/siteUrlPlugin.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

// seoMeta.ts 및 languages.ts 모듈 로드
async function loadI18nSource() {
  const seoMetaPath = path.join(rootDir, "client", "src", "lib", "i18n", "seoMeta.ts");
  const languagesPath = path.join(rootDir, "client", "src", "lib", "i18n", "languages.ts");

  const seoMetaCode = fs.readFileSync(seoMetaPath, "utf8");
  const languagesCode = fs.readFileSync(languagesPath, "utf8");

  // tsx / esbuild / dynamic eval 등으로 TS 소스에서 SEO_META & LANGUAGES 객체 추출
  // static evaluation of export const SEO_META and export const LANGUAGES
  const metaMatch = seoMetaCode.match(/export const SEO_META:\s*Record<LanguageCode,\s*SeoMetaItem>\s*=\s*(\{[\s\S]*?\});/);
  const langMatch = languagesCode.match(/export const LANGUAGES:\s*LanguageConfig\[\]\s*=\s*(\[[\s\S]*?\]);/);

  if (!metaMatch || !langMatch) {
    throw new Error("seoMeta.ts 또는 languages.ts에서 SEO_META / LANGUAGES 구문을 찾을 수 없습니다.");
  }

  // eval safely in context
  const SEO_META = eval(`(${metaMatch[1]})`);
  const LANGUAGES = eval(`(${langMatch[1]})`);

  return { SEO_META, LANGUAGES };
}

async function main() {
  if (process.argv.includes("--check-env")) {
    const siteUrl = resolveSiteUrl();
    console.log(`[build-i18n-shells] --check-env:`);
    console.log(`  SITE_URL: ${process.env.SITE_URL || "(unset)"}`);
    console.log(`  VERCEL_PROJECT_PRODUCTION_URL: ${process.env.VERCEL_PROJECT_PRODUCTION_URL || "(unset)"}`);
    console.log(`  Resolved URL: ${siteUrl || "(none)"}`);
    return;
  }

  const { SEO_META, LANGUAGES } = await loadI18nSource();
  const siteUrl = resolveSiteUrl();
  if (!siteUrl) {
    console.error("[build-i18n-shells] Neither SITE_URL nor VERCEL_PROJECT_PRODUCTION_URL is set. Exiting with code 1.");
    process.exit(1);
  }

  const distTargets = [
    path.join(rootDir, "dist"),
    path.join(rootDir, "dist", "public")
  ].filter(d => fs.existsSync(d));

  for (const distDir of distTargets) {
    const indexPath = path.join(distDir, "index.html");
    if (!fs.existsSync(indexPath)) continue;

    const baseHtml = fs.readFileSync(indexPath, "utf8");

    for (const langConfig of LANGUAGES) {
      if (langConfig.code === "ko") continue; // ko는 루트 index.html 사용

      const langCode = langConfig.code;
      const meta = SEO_META[langCode];
      if (!meta) {
        console.warn(`[build-i18n-shells] ${langCode}에 대한 SEO 메타 정보가 없습니다.`);
        continue;
      }

      let html = baseHtml;
      html = html.replace(/<html lang="[^"]*">/, `<html lang="${langCode}">`);
      html = html.replace(/<title>[^<]*<\/title>/, `<title>${meta.title}</title>`);
      html = html.replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${meta.description}" />`);
      html = html.replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${meta.title}" />`);
      html = html.replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${meta.description}" />`);
      html = html.replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${meta.title}" />`);
      html = html.replace(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${meta.description}" />`);

      if (langConfig.ogLocale) {
        html = html.replace(/<meta property="og:locale" content="[^"]*" \/>/, `<meta property="og:locale" content="${langConfig.ogLocale}" />`);
      } else {
        html = html.replace(/\s*<meta property="og:locale"[^>]*>\r?\n?/, "\n");
      }

      if (siteUrl) {
        const langUrl = `${siteUrl}/${langCode}/`;
        if (/<link rel="canonical"/.test(html)) {
          html = html.replace(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${langUrl}" />`);
        } else {
          html = html.replace(/(<meta name="description"[^>]*\/>)/, `$1\n    <link rel="canonical" href="${langUrl}" />`);
        }

        if (/<meta property="og:url"/.test(html)) {
          html = html.replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${langUrl}" />`);
        } else {
          html = html.replace(/(<meta property="og:locale"[^>]*\/>)/, `$1\n    <meta property="og:url" content="${langUrl}" />`);
        }
      } else {
        html = html.replace(/\s*<link rel="canonical"[^>]*>\r?\n?/g, "\n");
        html = html.replace(/\s*<meta property="og:url"[^>]*>\r?\n?/g, "\n");
      }

      const targetDir = path.join(distDir, langCode);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      const targetHtmlPath = path.join(targetDir, "index.html");
      fs.writeFileSync(targetHtmlPath, html, "utf8");
      console.log(`[build-i18n-shells] Generated static shell for ${langCode} -> ${path.relative(rootDir, targetHtmlPath)}`);
    }
  }

  console.log("✅ [build-i18n-shells] 8개 언어 정적 셸 생성 완료");
}

main().catch(err => {
  console.error("❌ [build-i18n-shells] 오류 발생:", err);
  process.exit(1);
});
