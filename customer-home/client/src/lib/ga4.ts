/**
 * Google Analytics 4 (GA4) 측정 도우미
 * 200줄 단일 책임 원칙 준수
 */
import { hasPiiKeys } from "../../../shared/analytics";
import { maskTokenPath } from "../../../shared/tokenPath";

declare global {
  interface Window {
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
    __gaInit?: boolean;
  }
}

export const GA_MEASUREMENT_ID = "G-YHK3C9JT0Y";

/**
 * 범용 GA4 이벤트 전송 함수
 * window.gtag 미정의 시 조용히 무시
 * PII 키 검출 시 전송하지 않고 console.warn 없이 조용히 무시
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
 * 쿼리 및 해시 제거 후 maskTokenPath 적용하여 토큰 비식별화
 */
export function gaPageView(pathname?: string): void {
  const raw = pathname ?? (typeof window !== "undefined" && window.location ? window.location.pathname : "/");
  const withoutHash = raw.split("#")[0] || "/";
  const cleanPath = withoutHash.split("?")[0] || "/";
  const maskedPath = maskTokenPath(cleanPath);
  const origin = typeof window !== "undefined" && window.location?.origin ? window.location.origin : "";
  const page_location = origin ? `${origin}${maskedPath}` : maskedPath;

  gaEvent("page_view", {
    page_location,
    page_path: maskedPath,
  });
}

/**
 * 상담 접수 완료 이벤트 (generate_lead)
 * 중복 방지: sessionStorage 키 `ga_lead_<id>`
 * sessionStorage 접근 실패 시 예외 던지지 않고 1회 전송
 * 개인정보 차단: 파라미터는 { source } 만 포함 (상담 id, 이름, 전화번호 전송 금지)
 */
export function gaLead(consultationId: string, source: string): void {
  if (!consultationId || typeof consultationId !== "string") return;
  const trimmedId = consultationId.trim();
  if (!trimmedId || trimmedId === "consultation-ok") return;

  const sessionKey = `ga_lead_${trimmedId}`;
  let alreadySent = false;
  try {
    if (typeof sessionStorage !== "undefined" && sessionStorage.getItem(sessionKey)) {
      alreadySent = true;
    }
  } catch {
    // sessionStorage 접근 제한 시 무시
  }
  if (alreadySent) return;

  try {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem(sessionKey, "1");
    }
  } catch {
    // SecurityError 등 발생해도 화면 흐름 중단 방지
  }

  gaEvent("generate_lead", {
    source: (source || "unknown").slice(0, 100),
  });
}

/**
 * 연락처(전화/카카오) 클릭 이벤트 (contact_click)
 */
export function gaContactClick(method: "phone" | "kakao", location: string): void {
  gaEvent("contact_click", {
    method,
    location: (location || "unknown").slice(0, 100),
  });
}
