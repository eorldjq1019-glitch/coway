import React from "react";
import { ChevronRight } from "lucide-react";

export function KakaoChannelSection({
  kakaoChannelUrl,
  onKakaoClick,
}: {
  kakaoChannelUrl?: string | null;
  onKakaoClick: () => void;
}) {
  return (
    <section className="py-12 px-4 max-w-[800px] mx-auto text-center">
      <span className="text-xs font-bold text-muted-foreground block mb-2">상담 채널 안내</span>
      <h2 className="text-2xl font-bold text-foreground mb-3">더 빠른 상담이 필요하다면</h2>
      <p className="text-xs sm:text-sm text-muted-foreground mb-6">카카오 채널을 통해 간편하게 문의하실 수 있어요.</p>
      {kakaoChannelUrl ? (
        <a
          onClick={onKakaoClick}
          href={kakaoChannelUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-border text-foreground bg-background font-bold text-sm hover:bg-muted transition-colors"
        >
          카카오 상담하기
        </a>
      ) : (
        <p className="text-xs text-muted-foreground">카카오 상담 채널은 곧 연결됩니다.</p>
      )}
      <div className="mt-6">
        <a href="/tools" className="text-xs font-semibold text-foreground hover:opacity-75 inline-flex items-center gap-1">
          활동 도구·시작 자료 둘러보기 <ChevronRight size={15} />
        </a>
      </div>
    </section>
  );
}

export function CustomerSiteSection({ customerSiteUrl }: { customerSiteUrl: string }) {
  return (
    <section className="py-14 px-4 bg-background border-t border-border text-center">
      <div className="max-w-[600px] mx-auto">
        <h2 className="text-xl sm:text-2xl font-bold text-foreground mb-4 leading-snug">
          우리 집에 필요한 코웨이 제품을 더 알고 싶다면?
        </h2>
        {customerSiteUrl ? (
          <a
            href={customerSiteUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl border border-border text-foreground font-bold text-xs sm:text-sm hover:bg-muted transition-colors"
          >
            홈페이지 방문하기 <ChevronRight size={14} />
          </a>
        ) : null}
      </div>
    </section>
  );
}
