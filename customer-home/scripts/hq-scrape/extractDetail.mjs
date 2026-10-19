export function isExcludedUrl(url) {
  if (typeof url !== "string") return true;
  const trimmed = url.trim();
  if (!trimmed.startsWith("https://")) return true;
  if (/['+$]/.test(trimmed)) return true;
  if (/bg_info/i.test(trimmed)) return true;
  const excludeRegex = /(?:ico[_\-]|icon|logo|banner|btn[_\-]|button|close|common|nav[_\-]img|first_login|tooltip|arrow|award)/i;
  if (excludeRegex.test(trimmed)) return true;
  return false;
}

export function extractDetailFromHtml(pdphtml) {
  if (typeof pdphtml !== "string" || !pdphtml.trim()) return [];
  const tokenRegex = /(?:<style[^>]*>([\s\S]*?)<\/style>|<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["'][^>]*>)/gi;
  const styleUrlRegex = /url\(\s*(?:"([^"]+)"|'([^']+)'|([^)\s]+))\s*\)/gi;
  const result = [];
  const seen = new Set();

  let match;
  while ((match = tokenRegex.exec(pdphtml)) !== null) {
    if (match[1] !== undefined) {
      const styleContent = match[1];
      let urlMatch;
      while ((urlMatch = styleUrlRegex.exec(styleContent)) !== null) {
        const u = (urlMatch[1] || urlMatch[2] || urlMatch[3] || "").trim();
        if (!u || isExcludedUrl(u)) continue;
        if (!seen.has(u)) {
          seen.add(u);
          result.push(u);
        }
      }
    } else if (match[2] !== undefined) {
      const u = (match[2] || "").trim();
      if (!u || isExcludedUrl(u)) continue;
      if (!seen.has(u)) {
        seen.add(u);
        result.push(u);
      }
    }
  }
  return result;
}

export function extractDetailFromApi(apiJson) {
  if (!apiJson || typeof apiJson !== "object") return [];
  const compList = apiJson.obj?.compProductList;
  if (!Array.isArray(compList) || compList.length === 0) return [];
  const lpList = compList[0]?.lpList;
  if (!Array.isArray(lpList)) return [];

  let targetPdphtml = "";
  for (const lp of lpList) {
    if (typeof lp?.pdphtml === "string" && lp.pdphtml.trim()) {
      targetPdphtml = lp.pdphtml;
      break;
    }
  }
  return extractDetailFromHtml(targetPdphtml);
}
