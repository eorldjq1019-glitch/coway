export function rewriteRobotsSitemaps(content, siteUrl) {
  const lines = (content || "").split(/\r?\n/).filter(
    (line) => !line.trim().toLowerCase().startsWith("sitemap:")
  );
  const base = lines.join("\n").trimEnd();
  const cleanUrl = siteUrl ? String(siteUrl).trim().replace(/\/+$/, "") : "";

  if (!cleanUrl) {
    return base ? `${base}\n` : "";
  }

  const sitemapLines = [
    `Sitemap: ${cleanUrl}/sitemap.xml`,
    `Sitemap: ${cleanUrl}/sitemap-store.xml`,
  ].join("\n");

  return base ? `${base}\n\n${sitemapLines}\n` : `${sitemapLines}\n`;
}
