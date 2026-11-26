/**
 * Content-Security-Policy (CSP) 공통 정책 정의
 * app.ts (Helmet) 및 vercel.json 양쪽에서 동일한 표준 정책을 공유하여 드리프트 방지
 * 200줄 단일 책임 원칙 준수
 */

export const CSP_DIRECTIVES = {
  defaultSrc: ["'self'"],
  scriptSrc: ["'self'", "https://www.google.com/recaptcha/", "https://www.gstatic.com/recaptcha/", "https://www.googletagmanager.com"], // 'unsafe-inline' 완전 제거
  styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
  imgSrc: ["'self'", "data:", "blob:", "https:"],
  fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
  connectSrc: [
    "'self'",
    "https://*.googleapis.com",
    "https://*.firebaseio.com",
    "https://*.supabase.co",
    "https://*.r2.cloudflarestorage.com",
    "https://*.r2.dev",
    "https://www.google.com/recaptcha/",
    "https://www.googletagmanager.com",
    "https://*.google-analytics.com",
    "https://*.analytics.google.com",
    "https://analytics.google.com",
    "https://stats.g.doubleclick.net",
  ],
  frameSrc: ["https://www.youtube-nocookie.com", "https://www.google.com/recaptcha/", "https://recaptcha.google.com/recaptcha/"],
  frameAncestors: ["'none'"],
  baseUri: ["'self'"],
  formAction: ["'self'"],
  reportUri: ["/api/csp-report"],
} as const;

export function buildCspHeaderString(): string {
  return [
    "default-src 'self'",
    "script-src 'self' https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.supabase.co https://*.r2.cloudflarestorage.com https://*.r2.dev https://www.google.com/recaptcha/ https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://analytics.google.com https://stats.g.doubleclick.net",
    "frame-src https://www.youtube-nocookie.com https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "report-uri /api/csp-report",
  ].join("; ");
}

export const CSP_HEADER_VALUE = buildCspHeaderString();

export function isCspEnforced(val = process.env.CSP_ENFORCE): boolean {
  return val === "1" || val === "true";
}

export function getCspHeaderName(val = process.env.CSP_ENFORCE): string {
  return isCspEnforced(val) ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only";
}
