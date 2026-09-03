import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { resolveSiteUrl } from "../vite/siteUrlPlugin.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const LANGUAGES = ["ko", "en", "ms", "th", "id", "vi", "zh", "ja"];

async function main() {
  const siteUrl = resolveSiteUrl();
  if (!siteUrl) {
    console.warn(
      "⚠️  [build-sitemap] SITE_URL / VERCEL_PROJECT_PRODUCTION_URL not set. Skipping sitemap generation."
    );
    return;
  }

  const today = new Date().toISOString().split("T")[0];

  const urlEntries = LANGUAGES.map((lang) => {
    const loc = lang === "ko" ? `${siteUrl}/` : `${siteUrl}/${lang}/`;
    const priority = lang === "ko" ? "1.0" : "0.8";
    return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
  });

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlEntries.join(
    "\n"
  )}\n</urlset>\n`;

  const distTargets = [
    path.join(rootDir, "dist"),
    path.join(rootDir, "dist", "public"),
  ].filter((d) => fs.existsSync(d));

  for (const distDir of distTargets) {
    // 1. Write sitemap.xml
    const sitemapPath = path.join(distDir, "sitemap.xml");
    fs.writeFileSync(sitemapPath, sitemapXml, "utf8");
    console.log(`[build-sitemap] Generated ${path.relative(rootDir, sitemapPath)}`);

    // 2. Append Sitemap to robots.txt
    const robotsPath = path.join(distDir, "robots.txt");
    let robotsContent = "";
    if (fs.existsSync(robotsPath)) {
      robotsContent = fs.readFileSync(robotsPath, "utf8").trimEnd();
    } else {
      const srcRobots = path.join(rootDir, "client", "public", "robots.txt");
      if (fs.existsSync(srcRobots)) {
        robotsContent = fs.readFileSync(srcRobots, "utf8").trimEnd();
      }
    }

    const sitemapDirective = `Sitemap: ${siteUrl}/sitemap.xml`;
    if (!robotsContent.includes(sitemapDirective)) {
      robotsContent = `${robotsContent}\n${sitemapDirective}\n`;
      fs.writeFileSync(robotsPath, robotsContent, "utf8");
      console.log(
        `[build-sitemap] Updated ${path.relative(rootDir, robotsPath)} with Sitemap directive`
      );
    }
  }

  console.log("✅ [build-sitemap] Sitemap & robots.txt 처리 완료");
}

main().catch((err) => {
  console.error("❌ [build-sitemap] 오류 발생:", err);
  process.exit(1);
});
