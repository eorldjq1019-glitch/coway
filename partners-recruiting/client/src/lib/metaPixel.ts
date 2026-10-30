/**
 * Meta Pixel (Facebook Pixel) 측정 도우미 (세컨드잡)
 * 200줄 단일 책임 원칙 준수
 */

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
    __metaPixelInit?: boolean;
  }
}

let isFirstPageView = true;

/**
 * 테스트 격리용 상태 초기화 함수
 */
export function _resetMetaPixelState(): void {
  isFirstPageView = true;
}

/**
 * Meta Pixel 페이지뷰 전송
 * 첫 번째 호출은 public/meta-pixel-init.js에서 이미 전송하므로 건너뛰고,
 * 이후 라우트 이동부터 fbq("track", "PageView") 전송
 */
export function metaPageView(): void {
  if (isFirstPageView) {
    isFirstPageView = false;
    return;
  }

  if (typeof window === "undefined" || typeof window.fbq !== "function") {
    return;
  }

  try {
    window.fbq("track", "PageView");
  } catch {
    // 실패 무시
  }
}

/**
 * Meta Pixel 파트너스 신청 접수 완료 이벤트 (Lead)
 * 개인정보 보호 및 규격 준수: 매개변수 없이 전송
 */
export function metaLead(): void {
  if (typeof window === "undefined" || typeof window.fbq !== "function") {
    return;
  }

  try {
    window.fbq("track", "Lead");
  } catch {
    // 실패 무시
  }
}
