import React, { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { TextSizeControl } from "./TextSizeControl";

export function SiteHeader() {
  const [location] = useLocation();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY >= 40);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const isApplyPage = location.startsWith("/apply");
  const isStrength = location === "/strength";
  const isHome = location === "/" || location === "/home";

  const handleHomeClick = (e: React.MouseEvent) => {
    if (location === "/") {
      e.preventDefault();
      const prefersReducedMotion =
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    }
  };

  return (
    <header className="sticky top-3 z-40 px-2 sm:px-3 max-w-[1168px] mx-auto w-full mb-4 sm:mb-5">
      <nav
        className={`site-header-nav w-full flex items-center justify-between px-2.5 sm:px-5 ${
          scrolled ? "scrolled" : ""
        }`}
        aria-label="주요 내비게이션"
      >
        {/* Left: Brand block */}
        <Link
          href="/"
          onClick={handleHomeClick}
          className="flex items-center gap-1.5 sm:gap-2 text-[#08304c] hover:opacity-85 no-underline flex-shrink-0 cursor-pointer"
          aria-label="코웨이 더좋은 공식대리점 홈으로 이동"
        >
          <img
            src="/brand/coway-logo-circle-64.webp"
            srcSet="/brand/coway-logo-circle-32.webp 1x, /brand/coway-logo-circle-64.webp 2x, /brand/coway-logo-circle-128.webp 4x"
            width={32}
            height={32}
            alt="코웨이"
            loading="eager"
            decoding="async"
            className="w-8 h-8 rounded-full flex-shrink-0"
          />
          <span
            className="hidden sm:block w-[1px] h-4 bg-[rgba(8,48,76,0.15)] flex-shrink-0"
            aria-hidden="true"
          />
          <div className="flex flex-col justify-center">
            <div className="inline-flex items-center gap-1 leading-tight">
              <span className="text-[12px] sm:text-[15px] font-bold text-[#08304c] tracking-tight whitespace-nowrap">
                코웨이 더좋은 공식대리점
              </span>
              <span className="rainbow-mark accent-dot" aria-hidden="true" />
            </div>
            <span className="text-[10.5px] font-medium text-[#5b7083] leading-none hidden sm:block whitespace-nowrap mt-0.5">
              공식대리점 세일즈 파트너
            </span>
          </div>
        </Link>

        {/* Center: Route Tabs */}
        <div
          className="flex items-center gap-1 bg-[#f1f5f9] p-1 rounded-full flex-shrink-0"
          role="tablist"
        >
          <Link
            href="/"
            onClick={handleHomeClick}
            role="tab"
            aria-selected={isHome}
            aria-current={isHome ? "page" : undefined}
            className={`min-h-[36px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full text-[13px] font-semibold transition-colors duration-150 no-underline cursor-pointer flex items-center justify-center ${
              isHome
                ? "bg-white text-[#08304c] shadow-[var(--shadow-subtle)]"
                : "text-[#5b7083] hover:text-[#08304c]"
            }`}
          >
            공식대리점이란
          </Link>
          <Link
            href="/strength"
            role="tab"
            aria-selected={isStrength}
            aria-current={isStrength ? "page" : undefined}
            className={`min-h-[36px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full text-[13px] font-semibold transition-colors duration-150 no-underline cursor-pointer flex items-center justify-center ${
              isStrength
                ? "bg-white text-[#08304c] shadow-[var(--shadow-subtle)]"
                : "text-[#5b7083] hover:text-[#08304c]"
            }`}
          >
            특장점
          </Link>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          <div className="hidden sm:flex items-center">
            <TextSizeControl />
          </div>
          {!isApplyPage && (
            <Link
              href="/apply"
              className="rainbow-outline h-9 px-3 sm:px-4 text-[13px] font-bold text-[#08304c] flex items-center justify-center no-underline cursor-pointer transition-opacity"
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
