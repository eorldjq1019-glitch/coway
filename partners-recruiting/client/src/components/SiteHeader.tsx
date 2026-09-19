import React, { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { TextSizeControl } from "./TextSizeControl";
import { ThemeToggle } from "./ThemeToggle";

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
    <header className="sticky top-3 z-40 px-2 sm:px-3 max-w-[1168px] mx-auto w-full mb-4 sm:mb-5 overflow-x-clip">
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
          className="flex items-center gap-1.5 sm:gap-2 text-foreground hover:opacity-85 no-underline flex-shrink-0 cursor-pointer min-w-0"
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
            className="hidden sm:block w-[1px] h-4 bg-border flex-shrink-0"
            aria-hidden="true"
          />
          <div className="flex flex-col justify-center min-w-0">
            <div className="inline-flex items-center gap-1 leading-tight">
              <span className="text-[12px] sm:text-[15px] font-bold text-foreground tracking-tight whitespace-nowrap">
                <span>코웨이</span>
                <span className="hidden sm:inline"> 더좋은 공식대리점</span>
              </span>
            </div>
            <span className="text-[10.5px] font-medium text-muted-foreground leading-none hidden sm:block whitespace-nowrap mt-0.5">
              공식대리점 세컨드잡
            </span>
          </div>
        </Link>

        {/* Center: Route Tabs */}
        <div
          className="flex items-center gap-1 bg-muted p-1 rounded-xl overflow-x-auto no-scrollbar flex-shrink min-w-0"
          role="tablist"
        >
          <Link
            href="/"
            onClick={handleHomeClick}
            role="tab"
            aria-selected={isHome}
            aria-current={isHome ? "page" : undefined}
            className={`min-h-[36px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[12px] sm:text-[13px] font-semibold transition-colors duration-150 no-underline cursor-pointer flex items-center justify-center whitespace-nowrap ${
              isHome
                ? "bg-background text-foreground shadow-[var(--shadow-subtle)]"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            공식대리점이란
          </Link>
          <Link
            href="/strength"
            role="tab"
            aria-selected={isStrength}
            aria-current={isStrength ? "page" : undefined}
            className={`min-h-[36px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[12px] sm:text-[13px] font-semibold transition-colors duration-150 no-underline cursor-pointer flex items-center justify-center whitespace-nowrap ${
              isStrength
                ? "bg-background text-foreground shadow-[var(--shadow-subtle)]"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            특장점
          </Link>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
          <ThemeToggle />
          <div className="hidden sm:flex items-center">
            <TextSizeControl />
          </div>
          {!isApplyPage && (
            <Link
              href="/apply"
              className="rainbow-outline h-9 px-2.5 sm:px-4 text-[12px] sm:text-[13px] font-bold text-primary-foreground bg-primary rounded-lg flex items-center justify-center no-underline cursor-pointer hover:opacity-90 transition-opacity whitespace-nowrap"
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
