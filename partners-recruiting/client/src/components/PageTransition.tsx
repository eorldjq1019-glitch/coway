/* Coway Second Job motion — 탭 간 전환은 짧고 명료하게, 모션 감소 환경에서는 즉시 이동한다. */
import { MouseEvent, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";

export function useTabPageTransition() {
  const [location, setLocation] = useLocation();
  const [isLeaving, setIsLeaving] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  const navigateWithTransition = (event: MouseEvent<HTMLAnchorElement>, target: string) => {
    event.preventDefault();
    if (target === location || isLeaving) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLocation(target);
      return;
    }

    setIsLeaving(true);
    timerRef.current = window.setTimeout(() => setLocation(target), 190);
  };

  return { isLeaving, navigateWithTransition };
}

export function usePageEntrance() {
  const [isEntering, setIsEntering] = useState(true);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIsEntering(false);
      return;
    }
    const frame = window.requestAnimationFrame(() => setIsEntering(false));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return isEntering;
}
