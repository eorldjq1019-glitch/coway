/**
 * customer-home SPA 화면 경로 목록 (Vercel source 문법)
 * CustomerApp.tsx의 라우트 중 vercel.json 앞단 규칙(서버 SEO/카탈로그/프로모션)이 처리하지 않는 경로.
 * 동적 세그먼트는 한 조각만 허용([^/]+)하여 /plan/a/b 등의 하위 경로는 404로 격리.
 */
export const SPA_ROUTE_SOURCES: readonly string[] = [
  "/",
  "/r/([^/]+)",
  "/plan/([^/]+)",
  "/confirm",
  "/confirm/([^/]+)",
  "/my-consultation/([^/]+)",
  "/partner/p/([^/]+)",
  "/privacy",
  "/terms",
  "/store",
  "/search",
  "/m/([^/]+)",
  "/p/([^/]+)",
  "/home-preview",
  "/404",
  "/showroom-k7q2m9xa",
] as const;
