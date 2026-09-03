import React, { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { getReferralCode, initReferralTracking } from "@/lib/referralCookie";
import { Sparkles, AlertTriangle, X } from "lucide-react";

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
      <div className="w-full bg-amber-500/15 border-b border-amber-500/30 text-amber-200 px-4 py-2.5 text-xs flex items-center justify-between backdrop-blur-md z-50">
        <div className="flex items-center gap-2 max-w-4xl mx-auto">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>추천인 코드가 만료되었거나 올바르지 않습니다. (일반 혜택으로 진행됩니다)</span>
        </div>
        <button
          type="button"
          onClick={() => setClosed(true)}
          className="text-amber-300 hover:text-white p-1"
          aria-label="닫기"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="w-full bg-gradient-to-r from-cyan-900/40 via-blue-900/30 to-cyan-900/40 border-b border-cyan-500/30 text-cyan-200 px-4 py-2.5 text-xs flex items-center justify-between backdrop-blur-md z-50 shadow-sm shadow-cyan-950/20">
      <div className="flex items-center gap-2 max-w-4xl mx-auto">
        <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0 animate-pulse" />
        <span>
          <b className="text-white font-semibold">{data.partnerName}</b> 파트너님의 추천으로 방문하셨습니다 (파트너스 특별 혜택 자동 적용)
        </span>
      </div>
      <button
        type="button"
        onClick={() => setClosed(true)}
        className="text-cyan-300 hover:text-white p-1 transition"
        aria-label="닫기"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export default ReferralBanner;
