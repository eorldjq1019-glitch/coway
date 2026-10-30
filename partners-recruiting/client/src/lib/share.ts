import { getAttribution, isReferralVerified } from "./attribution";

export const SHARE_DISCLAIMER = "※ 본 링크를 통한 공식대리점 가입 시 추천인에게 수수료가 발생할 수 있습니다.";

export interface ShareOptions {
  title?: string;
  text?: string;
  url?: string;
  referralCode?: string;
}

export function buildSharePayload(options?: ShareOptions) {
  const attribution = getAttribution();
  const verifiedRef = isReferralVerified() ? attribution.referralCode : undefined;
  const refCode = options?.referralCode || verifiedRef;

  let targetUrl = options?.url || (typeof window !== "undefined" ? window.location.href : "https://coway-partners.co.kr");
  try {
    const parsed = new URL(targetUrl);
    if (refCode) {
      parsed.searchParams.set("ref", refCode);
    }
    targetUrl = parsed.toString();
  } catch {}

  const baseTitle = options?.title || "장팀장렌탈 | 가전렌탈 세컨드잡";
  const rawText = options?.text || "약정 끝난 정수기, 소개만 해도 수수료. 가입비·교육비 0원으로 시작하는 가전렌탈 세컨드잡.";
  const fullText = `${rawText}\n${SHARE_DISCLAIMER}`;

  return {
    title: baseTitle,
    text: fullText,
    url: targetUrl,
  };
}

export async function share(options?: ShareOptions): Promise<{ method: "share" | "clipboard"; success: boolean }> {
  const payload = buildSharePayload(options);

  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share(payload);
      return { method: "share", success: true };
    } catch (e: any) {
      if (e.name === "AbortError") return { method: "share", success: false };
    }
  }

  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    const clipText = `${payload.title}\n${payload.url}\n${payload.text}`;
    await navigator.clipboard.writeText(clipText);
    return { method: "clipboard", success: true };
  }

  return { method: "clipboard", success: false };
}
