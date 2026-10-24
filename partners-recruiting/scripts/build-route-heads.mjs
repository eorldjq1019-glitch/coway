import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

function escapeAttr(str) {
  return str.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function getRouteHeads() {
  const tsPath = path.join(rootDir, "shared", "routeHeads.ts");
  if (!fs.existsSync(tsPath)) {
    throw new Error(`routeHeads.ts not found at ${tsPath}`);
  }
  const content = fs.readFileSync(tsPath, "utf-8");
  const urlMatch = content.match(/export const SITE_URL\s*=\s*"([^"]+)";/);
  const siteUrl = urlMatch ? urlMatch[1] : "https://good.cowaygoodlife.kr";

  const arrayMatch = content.match(/export const ROUTE_HEADS:\s*RouteHead\[\]\s*=\s*(\[[\s\S]*?\]);/);
  if (!arrayMatch) {
    throw new Error("Could not parse ROUTE_HEADS from shared/routeHeads.ts");
  }
  const routeHeads = eval(`(${arrayMatch[1]})`);
  return { siteUrl, routeHeads };
}

export function transformHtml(html, route, siteUrl) {
  let result = html;
  const canonicalUrl = route.path === "/" ? `${siteUrl}/` : `${siteUrl}${route.path}`;

  // Organization URL fix
  result = result.replace(/"url":\s*"https:\/\/partners\.coway\.com"/g, `"url": "${siteUrl}"`);

  // Title replacement
  result = result.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeAttr(route.title)}</title>`);

  // Description replacement
  result = result.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeAttr(route.description)}" />`,
  );

  // og:title & og:description replacement
  result = result.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeAttr(route.title)}" />`,
  );
  result = result.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeAttr(route.description)}" />`,
  );

  // og:image absolute url and dimensions
  const ogImageTag = `<meta property="og:image" content="${siteUrl}/og-partners.png" />\n    <meta property="og:image:width" content="960" />\n    <meta property="og:image:height" content="504" />`;
  result = result.replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, ogImageTag);

  // twitter:image addition after twitter:card
  const twitterImageTag = `<meta name="twitter:image" content="${siteUrl}/og-partners.png" />`;
  if (!result.includes('name="twitter:image"')) {
    result = result.replace(
      /(<meta\s+name="twitter:card"[^>]*>)/i,
      `$1\n    ${twitterImageTag}`,
    );
  }

  // Canonical and og:url and og:site_name injection
  const seoTags = [
    `<link rel="canonical" href="${canonicalUrl}" />`,
    `<meta property="og:url" content="${canonicalUrl}" />`,
    `<meta property="og:site_name" content="코웨이 더좋은 공식대리점" />`,
  ];
  if (route.noindex) {
    seoTags.push('<meta name="robots" content="noindex">');
  }

  // Ensure clean insertion in head before title
  const tagsBlock = seoTags.join("\n    ");
  result = result.replace(/(<title>)/i, `${tagsBlock}\n    $1`);

  // FAQ JSON-LD: keep on root (/), strip from non-root
  if (route.path !== "/") {
    result = result.replace(/\s*<!-- FAQ_JSONLD_PLACEHOLDER -->/g, "");
    result = result.replace(
      /\s*<script\s+type="application\/ld\+json"\s+id="faq-jsonld">[\s\S]*?<\/script>/gi,
      "",
    );
  }

  return result;
}

export function buildRouteHeads(options = {}) {
  const distDir = options.distDir || path.join(rootDir, "dist");
  const distPublicDir = options.distPublicDir || path.join(distDir, "public");
  const baseDistIndexPath = options.baseDistIndexPath || path.join(distDir, "index.html");

  if (!fs.existsSync(baseDistIndexPath)) {
    console.warn("⚠️ [build-route-heads] No base dist/index.html found at:", baseDistIndexPath);
    return;
  }

  const baseHtml = fs.readFileSync(baseDistIndexPath, "utf-8");
  const { siteUrl, routeHeads } = getRouteHeads();

  for (const route of routeHeads) {
    const transformed = transformHtml(baseHtml, route, siteUrl);

    if (route.path === "/") {
      fs.writeFileSync(path.join(distDir, "index.html"), transformed, "utf-8");
      if (fs.existsSync(distPublicDir)) {
        fs.writeFileSync(path.join(distPublicDir, "index.html"), transformed, "utf-8");
      }
    } else {
      const relSubDir = route.path.replace(/^\//, "");
      const targetDir = path.join(distDir, ...relSubDir.split("/"));
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(targetDir, "index.html"), transformed, "utf-8");

      if (fs.existsSync(distPublicDir)) {
        const targetPublicDir = path.join(distPublicDir, ...relSubDir.split("/"));
        fs.mkdirSync(targetPublicDir, { recursive: true });
        fs.writeFileSync(path.join(targetPublicDir, "index.html"), transformed, "utf-8");
      }
    }
  }

  console.log(`✅ [build-route-heads] Built route heads for ${routeHeads.length} routes.`);
}

if (process.argv[1] && process.argv[1].endsWith("build-route-heads.mjs")) {
  buildRouteHeads();
}
