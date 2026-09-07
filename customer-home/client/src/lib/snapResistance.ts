/**
 * Showroom Footer Snap & Resistance Logic (M39b)
 * 누적 200 임계값, 400ms 타임아웃, 제스처 영역(가전바/핸들/푸터) 제한
 */
import React from "react";

export const SNAP_RESISTANCE_THRESHOLD = 200;
export const SNAP_RESISTANCE_TIMEOUT_MS = 400;

export interface OverscrollAccumulatorOptions {
  threshold?: number;
  timeoutMs?: number;
  onTrigger?: (direction: "down" | "up") => void;
  onBounce?: (offset: number) => void;
  isGestureZone?: (target: EventTarget | null) => boolean;
}

export function isFooterGestureZone(target: EventTarget | null): boolean {
  if (!target || typeof (target as any).closest !== "function") return false;
  const el = target as Element;
  if (
    el.closest(
      ".floorplan-stage, .floorplan-img, .floorplan-picture, .scene-placed-product-wrapper, .floorplan-pin, .floorplan-svg-viewport, .realscene-canvas, canvas, .realscene-stage"
    )
  ) {
    return false;
  }
  if (
    el.closest(
      ".floorplan-view-container, .showroom-footer-handle, .showroom-bottom-dock-nav, .site-footer, .showroom-snap-footer, .showroom-footer-section"
    )
  ) {
    return true;
  }
  return false;
}

export function createOverscrollAccumulator(options: OverscrollAccumulatorOptions = {}) {
  const threshold = options.threshold ?? 200;
  const timeoutMs = options.timeoutMs ?? 400;
  let accumulated = 0;
  let lastTimestamp = 0;
  let lastDirection: "down" | "up" | null = null;

  return {
    add(delta: number, timestamp = Date.now(), target: EventTarget | null = null) {
      if (options.isGestureZone && target && !options.isGestureZone(target)) {
        accumulated = 0;
        return { accumulated: 0, triggered: false };
      }

      if (timestamp - lastTimestamp > timeoutMs) {
        accumulated = 0;
        lastDirection = null;
      }

      const currentDir: "down" | "up" = delta > 0 ? "down" : "up";
      if (lastDirection && currentDir !== lastDirection) {
        accumulated = 0;
      }

      lastDirection = currentDir;
      lastTimestamp = timestamp;
      accumulated += Math.abs(delta);

      if (accumulated >= threshold) {
        const dir = currentDir;
        accumulated = 0;
        lastDirection = null;
        options.onTrigger?.(dir);
        return { accumulated: 0, triggered: true, direction: dir };
      }

      if (accumulated > 0) {
        options.onBounce?.(currentDir === "down" ? 8 : -8);
      }

      return { accumulated, triggered: false, direction: currentDir };
    },
    reset() {
      accumulated = 0;
      lastTimestamp = 0;
      lastDirection = null;
    },
    getAccumulated() {
      return accumulated;
    },
  };
}

export function useSnapResistance(options: OverscrollAccumulatorOptions = {}) {
  const accumulatorRef = React.useRef<ReturnType<typeof createOverscrollAccumulator> | null>(null);
  if (!accumulatorRef.current) {
    accumulatorRef.current = createOverscrollAccumulator(options);
  }
  return accumulatorRef.current;
}

export function useShowroomSnapEffect(isSheetOpen: boolean) {
  const snapContainerRef = React.useRef<HTMLDivElement>(null);
  const footerRef = React.useRef<HTMLElement>(null);

  const scrollToFooter = React.useCallback(() => {
    const f = footerRef.current || document.querySelector<HTMLElement>(".showroom-snap-footer");
    const c = snapContainerRef.current || document.querySelector<HTMLDivElement>(".showroom-snap-container");
    if (f) {
      f.scrollIntoView({ behavior: "smooth" });
      if (c && f.offsetTop > 0) c.scrollTo({ top: f.offsetTop, behavior: "smooth" });
    }
  }, []);

  React.useEffect(() => {
    if (isSheetOpen) return;
    const getEl = () => snapContainerRef.current || document.querySelector<HTMLDivElement>(".showroom-snap-container");

    const acc = createOverscrollAccumulator({
      isGestureZone: isFooterGestureZone,
      onTrigger: (dir) => {
        const el = getEl();
        if (dir === "down") scrollToFooter();
        else if (el) el.scrollTo({ top: 0, behavior: "smooth" });
      },
    });

    const handleWheel = (e: WheelEvent) => {
      const el = getEl();
      if (!el) return;
      if (el.scrollTop === 0 && e.deltaY > 0) {
        if (!isFooterGestureZone(e.target)) return;
        const res = acc.add(e.deltaY, Date.now(), e.target);
        if (!res.triggered) e.preventDefault();
      } else if (el.scrollTop > 0 && e.deltaY < 0) {
        const res = acc.add(e.deltaY, Date.now(), e.target);
        if (!res.triggered) e.preventDefault();
      }
    };

    let touchStartY = 0;
    let isTouchActive = false;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || !isFooterGestureZone(e.target)) {
        isTouchActive = false;
        return;
      }
      touchStartY = e.touches[0].clientY;
      isTouchActive = true;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isTouchActive || e.touches.length !== 1) return;
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!isTouchActive) return;
      isTouchActive = false;
      const el = getEl();
      if (!el || e.changedTouches.length !== 1) return;
      const diffY = touchStartY - e.changedTouches[0].clientY;
      if (diffY >= 80 && el.scrollTop === 0) scrollToFooter();
      else if (diffY <= -80 && el.scrollTop > 0) el.scrollTo({ top: 0, behavior: "smooth" });
    };

    window.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("touchend", handleTouchEnd, { passive: true });

    return () => {
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  }, [isSheetOpen, scrollToFooter]);

  return { snapContainerRef, footerRef, scrollToFooter };
}

export const snapResistance = {
  createOverscrollAccumulator,
  useSnapResistance,
  useShowroomSnapEffect,
  isFooterGestureZone,
  THRESHOLD: 200,
  TIMEOUT_MS: 400,
};
