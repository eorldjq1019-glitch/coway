/**
 * Google Analytics 4 (GA4) 측정 도우미 (세컨드잡)
 * 200줄 단일 책임 원칙 준수
 */

import { metaPageView, metaLead } from "./metaPixel";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __gaInit?: boolean;
  }
}

export const GA_MEASUREMENT_ID = "G-YHK3C9JT0Y";

const PII_FORBIDDEN_KEYS = [
  "name",
  "phone",
  "tel",
  "email",
  "referralcode",
  "code",
  "token",
  "customername",
  "residentnumber",
  "ssn",
  "password",
  "accountnumber",
  "address",
] as const;

export function hasPiiKeys(obj: unknown): boolean {
  if (!obj || typeof obj !== "object") return false;
  for (const key of Object.keys(obj)) {
    const lower = key.toLowerCase();
    if (PII_FORBIDDEN_KEYS.some((pii) => lower.includes(pii))) {
      return true;
    }
    const val = (obj as Record<string, unknown>)[key];
    if (val && typeof val === "object" && hasPiiKeys(val)) {
      return true;
    }
  }
  return false;
}

/**
 * 범용 GA4 이벤트 전송 함수
 * window.gtag 미정의 시 조용히 무시
 * PII 키 검출 시 전송하지 않고 조용히 무시
 * 값은 string, number, boolean만 허용하며 string은 100자로 자름
 */
export function gaEvent(name: string, params?: Record<string, unknown>): void {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  if (!name || typeof name !== "string") return;

  let sanitized: Record<string, string | number | boolean> | undefined;
  if (params && typeof params === "object") {
    if (hasPiiKeys(params)) {
      return;
    }
    sanitized = {};
    for (const [key, val] of Object.entries(params)) {
      if (typeof val === "string") {
        sanitized[key] = val.slice(0, 100);
      } else if (typeof val === "number" && !Number.isNaN(val)) {
        sanitized[key] = val;
      } else if (typeof val === "boolean") {
        sanitized[key] = val;
      }
    }
  }

  if (sanitized && Object.keys(sanitized).length > 0) {
    window.gtag("event", name, sanitized);
  } else {
    window.gtag("event", name);
  }
}

/**
 * 페이지뷰 수동 전송
 * 쿼리 및 해시 제거 (세컨드잡 토큰 비식별화)
 */
export function gaPageView(pathname?: string): void {
  const raw = pathname !== undefined ? pathname : (typeof window !== "undefined" && window.location ? window.location.pathname : "/");
  const withoutHash = raw.split("#")[0] || "/";
  const cleanPath = withoutHash.split("?")[0] || "/";
  const origin = typeof window !== "undefined" && window.location?.origin ? window.location.origin : "";
  const page_location = origin ? `${origin}${cleanPath}` : cleanPath;

  gaEvent("page_view", {
    page_location,
    page_path: cleanPath,
  });
  metaPageView();
}

/**
 * 파트너스 신청 접수 완료 이벤트 (generate_lead)
 * 값 파라미터 없이 1회 전송
 */
export function gaLead(): void {
  gaEvent("generate_lead");
  metaLead();
}

/**
 * 주 버튼 클릭 이벤트 (cta_click)
 */
export function gaCtaClick(location: string): void {
  gaEvent("cta_click", {
    location: (location || "unknown").slice(0, 100),
  });
}
