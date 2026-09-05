import React, { useEffect, useState } from "react";
import { Link } from "wouter";

interface ConsultBarProps {
  heroTargetId?: string;
}

export function ConsultBar({ heroTargetId = "hero-cta" }: ConsultBarProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const target = document.getElementById(heroTargetId);
    if (!target) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        // 히어로 CTA가 보이면 하단 바 숨김, 뷰포트를 벗어나면 표시
        setVisible(!entry.isIntersecting);
      },
      { threshold: 0.1 }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [heroTargetId]);

  if (!visible) return null;

  return (
    <div
      className="fixed bottom-4 left-4 right-4 z-40 max-w-[560px] mx-auto transition-all duration-300 ease-out"
      role="region"
      aria-label="상담 신청 빠른 실행"
    >
      <div className="h-14 px-5 bg-white border border-[oklab(0_0_0/0.06)] rounded-[28px] shadow-[var(--shadow-md)] flex items-center justify-between gap-3">
        <div className="text-xs text-[#08304c] font-medium leading-tight">
          <span className="font-bold block">궁금한 점이 있으신가요?</span>
          <span className="text-[#797979]">부담 없이 상담 신청해 보세요</span>
        </div>
        <Link
          href="/apply"
          className="rainbow-outline px-4 py-2 text-xs font-bold text-[#08304c] no-underline hover:opacity-90 flex-shrink-0"
        >
          파트너스 신청하기
        </Link>
      </div>
    </div>
  );
}

export default ConsultBar;
