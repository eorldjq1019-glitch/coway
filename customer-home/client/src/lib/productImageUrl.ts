import { toSlug } from "../../../shared/productImageSlug.js";

export type ProductImageSize = "full" | "thumb";

/**
 * 안전한 이미지 슬러그 정규화 헬퍼 (toSlug 연동)
 */
export function normalizeImageKey(key: string): string {
  if (!key) return "";
  return key.startsWith("products/") ? key : toSlug(key);
}

/**
 * R2 제품 이미지 상대 키를 완전한 서빙 URL로 변환합니다.
 * VITE_R2_PUBLIC_URL이 설정되어 있으면 R2 공개 CDN URL을 사용하고,
 * 설정되지 않은 환경에서는 기존 /manus-storage 프록시로 안전하게 폴백합니다.
 */
export function imageUrl(key: string, size?: ProductImageSize): string {
  if (!key) return "";

  // 이미 프로토콜이 붙은 절대 URL인 경우 그대로 반환
  if (key.startsWith("http://") || key.startsWith("https://") || key.startsWith("data:")) {
    return key;
  }

  let finalKey = key.replace(/^\/+/, "");

  if (size) {
    if (finalKey.includes(".full.webp") && size === "thumb") {
      finalKey = finalKey.replace(".full.webp", ".thumb.webp");
    } else if (finalKey.includes(".thumb.webp") && size === "full") {
      finalKey = finalKey.replace(".thumb.webp", ".full.webp");
    }
  }

  const publicUrl = (typeof import.meta !== "undefined" && import.meta.env?.VITE_R2_PUBLIC_URL) || "";

  if (publicUrl) {
    const base = publicUrl.replace(/\/+$/, "");
    return `${base}/${finalKey}`;
  }

  return `/manus-storage/${finalKey}`;
}

export default imageUrl;
