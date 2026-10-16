/**
 * customer-home/scripts/officialBanners.mjs
 * 순수 헬퍼 모듈: 링크 추출, prdno 추출, 배너 분류, 마감일 계산, 파일명 slugify, StoreBanner 변환
 */

export function extractLinkUrl(href) {
  if (!href) return null;
  const trimmed = href.trim();
  const uriMatch = trimmed.match(/javascript:\s*uriEncoding\(\s*['"]([^'"]+)['"]/i);
  if (uriMatch) {
    return uriMatch[1].trim();
  }
  return trimmed;
}

export function prdnoFromUrl(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url, "https://www.coway.com");
    const val = parsed.searchParams.get("prdno");
    if (val && /^\d+$/.test(val)) {
      return parseInt(val, 10);
    }
  } catch {}
  const match = String(url).match(/[?&]prdno=(\d+)/);
  if (match) {
    return parseInt(match[1], 10);
  }
  return null;
}

const EXCLUDE_KEYWORD_REGEX = /사업자\s*라운지|코디매칭|로그인|파트너스/;
const EXCLUDE_URL_REGEX = /\/(login|member|cs|customer|service|cody|b2b)(\/|\?|$)/i;

export function classifyBanner({ alt = "", linkUrl = "", defaultKind = "hero" }) {
  const cleanAlt = String(alt || "").trim();
  const cleanUrl = String(linkUrl || "").trim();

  if (EXCLUDE_KEYWORD_REGEX.test(cleanAlt)) {
    return null;
  }
  if (EXCLUDE_URL_REGEX.test(cleanUrl)) {
    return null;
  }

  // 접두어 제거
  const title = cleanAlt.replace(/^(PC|MO|pc|mo)_메인_/, "").trim();
  if (!title) {
    return null;
  }

  return {
    title,
    kind: defaultKind,
  };
}

export function endAtFromTitle(title, now = new Date()) {
  if (!title) return null;
  const match = String(title).match(/(\d{1,2})월/);
  if (!match) return null;

  const month = parseInt(match[1], 10);
  if (month < 1 || month > 12) return null;

  const year = now.getFullYear();
  // KST: UTC+9. Month is 1-indexed. Last day of month: new Date(Date.UTC(year, month, 0))
  // Last day at 23:59:59 KST is 14:59:59 UTC
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const d = new Date(Date.UTC(year, month - 1, lastDay, 14, 59, 59, 0));
  return d.toISOString();
}

export function slugifyBannerFile(title, idx = 0) {
  const safeTitle = String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const num = String(idx).padStart(2, "0");
  return safeTitle ? `banner-${num}-${safeTitle}` : `banner-${num}`;
}

export function toStoreBannerDoc(b, ourProductId, now = new Date()) {
  const startAt = now.toISOString();
  const endAt = endAtFromTitle(b.title, now);

  let linkUrl = "/benefits";
  if (ourProductId) {
    linkUrl = `/product/${ourProductId}`;
  } else if (b.officialLink) {
    const prdno = prdnoFromUrl(b.officialLink);
    if (!prdno && b.officialLink.includes("/event/")) {
      linkUrl = "/benefits";
    }
  }

  return {
    id: b.id || `official-${b.rawNumber || b.order || 0}-${b.kind}`,
    kind: b.kind || "hero",
    title: b.title,
    subtitle: b.subtitle ?? null,
    imageUrl: b.imageUrl || b.pcSrc || "",
    mobileImageUrl: b.mobileImageUrl || b.mobileSrc || null,
    linkUrl,
    videoUrl: null,
    order: typeof b.order === "number" ? b.order : 0,
    visible: true,
    startAt,
    endAt,
  };
}
