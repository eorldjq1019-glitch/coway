import React from "react";
import { Link, useLocation } from "wouter";
import { TextSizeControl } from "./TextSizeControl";

export function SiteHeader() {
  const [location] = useLocation();
  const isApplyPage = location.startsWith("/apply");
  const isStrength = location === "/strength";
  const isHome = location === "/" || location === "/home";

  return (
    <header className="sticky top-3 z-40 px-3 max-w-[1168px] mx-auto w-full">
      <nav
        className="h-14 rounded-[28px] bg-white border border-[oklab(0_0_0/0.06)] flex items-center justify-between px-4 sm:px-6 shadow-[var(--shadow-md)]"
        aria-label="주요 내비게이션"
      >
        {/* Left: Brand mark & Wordmark */}
        <Link
          href="/"
          className="flex items-center gap-2 text-[#08304c] font-bold text-sm tracking-tight hover:opacity-85 no-underline"
          aria-label="코웨이 파트너스 홈으로 이동"
        >
          <span className="rainbow-mark" aria-hidden="true" />
          <span>코웨이 파트너스</span>
        </Link>

        {/* Center: Route Tabs */}
        <div className="flex items-center gap-1 bg-[#ffffff] p-1 rounded-[28px]" role="tablist">
          <Link
            href="/"
            role="tab"
            aria-selected={isHome}
            aria-current={isHome ? "page" : undefined}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors no-underline ${
              isHome
                ? "bg-[#e8f1ff] text-[#08304c]"
                : "text-[#797979] hover:text-[#08304c]"
            }`}
          >
            파트너스란
          </Link>
          <Link
            href="/strength"
            role="tab"
            aria-selected={isStrength}
            aria-current={isStrength ? "page" : undefined}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors no-underline ${
              isStrength
                ? "bg-[#e8f1ff] text-[#08304c]"
                : "text-[#797979] hover:text-[#08304c]"
            }`}
          >
            특장점
          </Link>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center">
            <TextSizeControl />
          </div>
          {!isApplyPage && (
            <Link
              href="/apply"
              className="text-xs font-semibold text-[#08304c] hover:opacity-80 px-2 py-1.5 transition-opacity no-underline"
            >
              신청하기
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}

export default SiteHeader;
