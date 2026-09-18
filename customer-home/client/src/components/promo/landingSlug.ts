export const SLUG_RE = /^[a-z0-9]{6,12}$/;

/**
 * 소문자화 및 trim 처리 후 6~12자리 영소문자/숫자 규격 검증
 */
export function normalizeLandingSlug(raw: string | undefined): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().toLowerCase();
  if (!SLUG_RE.test(trimmed)) return null;
  return trimmed;
}

/**
 * 혼동 문자(i, l, o, 0, 1)를 제외한 31자 알파벳 기반 고유 경로 난수 생성
 */
export function generateLandingSlug(len = 8): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let result = "";
  for (let i = 0; i < len; i++) {
    result += chars[bytes[i] % chars.length];
  }
  return result;
}

/**
 * 상담 접수 source 필드 생성
 */
export function buildPromoSource(
  slug: string | null,
  utm: Record<string, string>
): {
  channel: "promo";
  landing: string;
  landingSlug?: string;
  [key: string]: string | undefined;
} {
  return {
    channel: "promo",
    landing: slug ? `/p/${slug}` : "/promo",
    landingSlug: slug ?? undefined,
    ...utm,
  };
}
