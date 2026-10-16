import { useEffect, useRef, useState, useCallback, RefObject } from "react";

interface UseInViewAutoplayOptions {
  totalSlides: number;
  intervalMs?: number;
  onNext: () => void;
}

export function useInViewAutoplay<T extends HTMLElement = HTMLDivElement>(
  containerRef: RefObject<T | null>,
  { totalSlides, intervalMs = 4000, onNext }: UseInViewAutoplayOptions
) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [isInView, setIsInView] = useState(false);
  const userInteractedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const handleUserInteraction = useCallback(() => {
    userInteractedRef.current = true;
    setIsPlaying(false);
    clearTimer();
  }, [clearTimer]);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      userInteractedRef.current = true;
      setIsPlaying(false);
      clearTimer();
    } else {
      userInteractedRef.current = false;
      setIsPlaying(true);
    }
  }, [isPlaying, clearTimer]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setIsInView(Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.5));
      },
      { threshold: [0, 0.5, 1.0] }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [containerRef]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const prefersReducedMotion = mediaQuery.matches;
    const hardwareConcurrency = navigator.hardwareConcurrency || 4;
    const isLowSpec = hardwareConcurrency <= 4;

    if (prefersReducedMotion || isLowSpec) {
      setIsPlaying(false);
      return;
    }

    const handleVisibility = () => {
      if (document.hidden) {
        clearTimer();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [clearTimer]);

  useEffect(() => {
    clearTimer();
    if (!isPlaying || !isInView || userInteractedRef.current || totalSlides <= 1) {
      return;
    }

    timerRef.current = setInterval(() => {
      if (!document.hidden && !userInteractedRef.current) {
        onNext();
      }
    }, intervalMs);

    return () => clearTimer();
  }, [isPlaying, isInView, totalSlides, intervalMs, onNext, clearTimer]);

  return {
    isPlaying,
    isInView,
    togglePlay,
    handleUserInteraction,
  };
}
