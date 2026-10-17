import { VERIFICATION_CODE_REGEX } from "../../shared/homeBenefits.js";
import { escapeHtml } from "./storeSeoRender.js";

export function siteVerificationMetaTags(cfg: unknown): string {
  if (!cfg || typeof cfg !== "object") return "";
  const data = cfg as Record<string, unknown>;
  const tags: string[] = [];

  const google = typeof data.google === "string" ? data.google.trim() : "";
  if (google && VERIFICATION_CODE_REGEX.test(google)) {
    tags.push(`<meta name="google-site-verification" content="${escapeHtml(google)}">`);
  }

  const naver = typeof data.naver === "string" ? data.naver.trim() : "";
  if (naver && VERIFICATION_CODE_REGEX.test(naver)) {
    tags.push(`<meta name="naver-site-verification" content="${escapeHtml(naver)}">`);
  }

  return tags.join("\n  ");
}
