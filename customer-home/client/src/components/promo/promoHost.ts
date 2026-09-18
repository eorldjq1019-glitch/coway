export const PROMO_HOST_PREFIX = "promo.";

export function isPromoHost(hostname: string): boolean {
  if (!hostname) return false;
  const lower = hostname.toLowerCase();
  return lower.startsWith(PROMO_HOST_PREFIX) || lower === "promo.localhost";
}

export function promoCanonical(hostname: string, _path?: string): string {
  if (isPromoHost(hostname)) {
    return "https://promo.cowaygoodlife.kr/";
  }
  return "https://coway.cowaygoodlife.kr/promo";
}
