import type { FirebaseApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider, type AppCheck } from "firebase/app-check";
import { captureClientError } from "./monitoring";

export const RECAPTCHA_ENTERPRISE_SITE_KEY = "6LeWMSUuAAAAAF11AIiERebIzDjiwIohpV-yQqiC";

type AppCheckEnv = { MODE: string; DEV: boolean; VITE_APPCHECK_DEBUG_TOKEN?: string };

// 관리자 화면에서만 import 되는 firebase.ts 가 부른다 — 고객 화면에는 reCAPTCHA 가 실리지 않는다(사용량 무료 한도 보호).
export function initAdminAppCheck(app: FirebaseApp, env: AppCheckEnv): AppCheck | null {
  if (env.MODE === "test") return null;
  if (env.DEV) {
    if (!env.VITE_APPCHECK_DEBUG_TOKEN) return null; // localhost 는 키 도메인 목록에 없다
    (globalThis as any).FIREBASE_APPCHECK_DEBUG_TOKEN = env.VITE_APPCHECK_DEBUG_TOKEN;
  }
  try {
    return initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_ENTERPRISE_SITE_KEY),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (err) {
    captureClientError(err);
    return null;
  }
}
