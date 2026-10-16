import React, { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { getReferralCode, initReferralTracking } from "@/lib/referralCookie";
import { Sparkles, AlertTriangle, X } from "lucide-react";

export const REFERRAL_BANNER_TEXT = {
  invalidCode: "추천인 코드가 만료되었거나 올바르지 않습니다. (일반 혜택으로 진행됩니다)",
  close: "닫기",
  partnerSuffix: "공식 파트너님의 추천으로 방문하셨습니다",
  bannerText: (name: string) => `${name} 공식 파트너님의 추천으로 방문하셨습니다`,
} as const;

export function ReferralBanner() {
  const [code, setCode] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    // 1. Initialize tracking from URL or 30-day cookie
    const active = initReferralTracking() || getReferralCode();
    if (active) {
      setCode(active);
    }
  }, []);

  const { data, isLoading } = trpc.products.validateReferralCode.useQuery(
    { code: code || "" },
    {
      enabled: Boolean(code && !closed),
      staleTime: 10 * 60 * 1000,
    }
  );

  useEffect(() => {
    // 무효 코드일 경우 5초 후 자동 닫힘
    if (data && !data.valid) {
      const timer = setTimeout(() => {
        setClosed(true);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [data]);

  if (!code || closed || isLoading || !data) {
    return null;
  }

  if (!data.valid) {
    return (
      <div className="w-full bg-muted border-b border-border text-muted-foreground px-4 py-2.5 text-xs flex items-center justify-between z-50">
        <div className="flex items-center gap-2 max-w-4xl mx-auto">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <span>{REFERRAL_BANNER_TEXT.invalidCode}</span>
        </div>
        <button
          type="button"
          onClick={() => setClosed(true)}
          className="text-muted-foreground hover:text-foreground p-1"
          aria-label={REFERRAL_BANNER_TEXT.close}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="w-full bg-muted border-b border-border text-foreground px-4 py-2.5 text-xs flex items-center justify-between z-50">
      <div className="flex items-center gap-2 max-w-4xl mx-auto">
        <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" />
        <span>
          <b className="text-foreground font-semibold">{data.partnerName}</b> {REFERRAL_BANNER_TEXT.partnerSuffix}
        </span>
      </div>
      <button
        type="button"
        onClick={() => setClosed(true)}
        className="text-muted-foreground hover:text-foreground p-1 transition"
        aria-label={REFERRAL_BANNER_TEXT.close}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export default ReferralBanner;
