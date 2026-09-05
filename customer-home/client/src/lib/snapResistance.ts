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
  if (el.closest(".hybrid-1an-main-stage, .floorplan-svg-viewport, .realscene-canvas, canvas")) {
    return false;
  }
  if (
    el.closest(
      ".showroom-footer-handle, .showroom-bottom-dock-nav, .site-footer, .showroom-snap-footer, .showroom-footer-section"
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
    footerRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  React.useEffect(() => {
    const el = snapContainerRef.current;
    if (!el || isSheetOpen) return;

    const acc = createOverscrollAccumulator({
      isGestureZone: isFooterGestureZone,
      onTrigger: (dir) => {
        if (dir === "down") {
          footerRef.current?.scrollIntoView({ behavior: "smooth" });
        } else {
          el.scrollTo({ top: 0, behavior: "smooth" });
        }
      },
    });

    const handleWheel = (e: WheelEvent) => {
      if (el.scrollTop === 0 && e.deltaY > 0) {
        if (!isFooterGestureZone(e.target)) return;
        const res = acc.add(e.deltaY, Date.now(), e.target);
        if (!res.triggered) e.preventDefault();
      } else if (el.scrollTop > 0 && e.deltaY < 0) {
        const res = acc.add(e.deltaY, Date.now(), e.target);
        if (!res.triggered) e.preventDefault();
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [isSheetOpen]);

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
