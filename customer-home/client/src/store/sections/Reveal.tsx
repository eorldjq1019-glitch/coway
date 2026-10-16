import React, { useEffect, useRef, useState } from "react";

interface RevealProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Reveal 등장 안전장치 컴포넌트
 * 기본 상태는 보임(isRevealed = true)으로 설정되어 있으며,
 * IntersectionObserver로 화면 진입 시 자연스러운 등장 효과(16px 위로, 400ms)를 부여합니다.
 * 마운트 후 관찰이 2 rAF 내에 정상 동작하지 않거나 reduced-motion인 경우 즉시 보입니다.
 */
export function Reveal({ children, className = "" }: RevealProps) {
  const domRef = useRef<HTMLDivElement>(null);
  const [isRevealed, setIsRevealed] = useState(false);
  const [isObserverReady, setIsObserverReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      setIsRevealed(true);
      return;
    }

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mediaQuery.matches || typeof IntersectionObserver === "undefined") {
      setIsRevealed(true);
      return;
    }

    let raf1: number;
    let raf2: number;
    let fallbackTimeout: ReturnType<typeof setTimeout>;

    // 2 rAF 내 관찰 준비 및 안전 타임아웃
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setIsObserverReady(true);
      });
    });

    fallbackTimeout = setTimeout(() => {
      setIsRevealed(true);
    }, 600);

    const el = domRef.current;
    if (!el) {
      setIsRevealed(true);
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
        clearTimeout(fallbackTimeout);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting) {
          setIsRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(el);

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      clearTimeout(fallbackTimeout);
      observer.disconnect();
    };
  }, []);

  // 관찰 전이거나 이미 보였으면 opacity 1, transform none
  const shouldAnimate = isObserverReady && !isRevealed;

  return (
    <div
      ref={domRef}
      className={`transition-all duration-400 ease-out ${
        shouldAnimate
          ? "opacity-[0.001] translate-y-4"
          : "opacity-100 translate-y-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export default Reveal;
