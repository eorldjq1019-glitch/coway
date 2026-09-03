import type { Plugin } from "vite";

/**
 * Resolves the canonical site URL from environment variables.
 * Priority:
 * 1. SITE_URL (ensures https:// and removes trailing slashes)
 * 2. VERCEL_PROJECT_PRODUCTION_URL (ensures https:// and removes trailing slashes)
 * 3. Empty string if neither is set
 */
export function resolveSiteUrl(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env
): string {
  const rawSiteUrl = env.SITE_URL?.trim();
  if (rawSiteUrl) {
    const withProtocol = /^https?:\/\//i.test(rawSiteUrl)
      ? rawSiteUrl
      : `https://${rawSiteUrl}`;
    return withProtocol.replace(/\/+$/, "");
  }

  const vercelUrl = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelUrl) {
    const withProtocol = /^https?:\/\//i.test(vercelUrl)
      ? vercelUrl
      : `https://${vercelUrl}`;
    return withProtocol.replace(/\/+$/, "");
  }

  return "";
}

/**
 * Vite plugin to inject site URL into client environment and HTML templates.
 */
export function siteUrlPlugin(): Plugin {
  const siteUrl = resolveSiteUrl();

  return {
    name: "site-url-plugin",
    config() {
      return {
        define: {
          "import.meta.env.VITE_SITE_URL": JSON.stringify(siteUrl),
        },
      };
    },
    transformIndexHtml(html: string) {
      if (siteUrl) {
        return html.replaceAll("__SITE_URL__", siteUrl);
      }
      // If empty, remove any line containing __SITE_URL__
      return html
        .split(/\r?\n/)
        .filter((line) => !line.includes("__SITE_URL__"))
        .join("\n");
    },
  };
}
