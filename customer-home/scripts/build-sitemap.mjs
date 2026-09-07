import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { resolveSiteUrl } from "../vite/siteUrlPlugin.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const LANGUAGES = ["ko", "en", "ms", "th", "id", "vi", "zh", "ja"];
async function main() {
  const distTargets = [
    path.join(rootDir, "dist"),
    path.join(rootDir, "dist", "public"),
  ].filter((d) => fs.existsSync(d));

  const siteUrl = resolveSiteUrl();
  if (!siteUrl) {
    if (process.env.NODE_ENV === "production") {
      console.error(
        "❌ [build-sitemap] SITE_URL / VERCEL_PROJECT_PRODUCTION_URL not set in production build!"
      );
      process.exit(1);
    }
    console.warn(
      "⚠️  [build-sitemap] SITE_URL / VERCEL_PROJECT_PRODUCTION_URL not set. Skipping sitemap generation."
    );
    const staleFiles = [
      path.join(rootDir, "dist", "sitemap.xml"),
      path.join(rootDir, "dist", "public", "sitemap.xml"),
    ];
    for (const file of staleFiles) {
      if (fs.existsSync(file)) {
        fs.rmSync(file, { force: true });
        console.log(`[build-sitemap] Removed stale ${path.relative(rootDir, file)}`);
      }
    }
    for (const distDir of distTargets) {
      const robotsPath = path.join(distDir, "robots.txt");
      if (fs.existsSync(robotsPath)) {
        const content = fs.readFileSync(robotsPath, "utf8");
        const cleaned = content
          .split(/\r?\n/)
          .filter((line) => !line.trim().toLowerCase().startsWith("sitemap:"))
          .join("\n")
          .trimEnd();
        fs.writeFileSync(robotsPath, cleaned + "\n", "utf8");
      }
    }
    return;
  }

  if (siteUrl.includes("example.com")) {
    console.error("❌ [build-sitemap] example.com detected in siteUrl!");
    process.exit(1);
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

  if (sitemapXml.includes("example.com")) {
    console.error("❌ [build-sitemap] example.com detected in sitemap XML!");
    process.exit(1);
  }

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

    // Verify written file
    const written = fs.readFileSync(sitemapPath, "utf8");
    if (written.includes("example.com")) {
      console.error(`❌ [build-sitemap] example.com found in ${sitemapPath}!`);
      process.exit(1);
    }
  }

  console.log("✅ [build-sitemap] Sitemap & robots.txt 처리 완료");
}

main().catch((err) => {
  console.error("❌ [build-sitemap] 오류 발생:", err);
  process.exit(1);
});
