import { useState, useRef, useEffect, useCallback } from 'react';

export interface UseProductZoomOptions {
  resetKey?: string | number;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
}

export function clampScale(scale: number): number {
  return Math.min(3, Math.max(1, Math.round(scale * 100) / 100));
}

export function computePinchScale(
  initialScale: number,
  initialDist: number,
  currentDist: number
): number {
  if (initialDist <= 0) return initialScale;
  return clampScale(initialScale * (currentDist / initialDist));
}

export function clampPan(
  pan: { x: number; y: number },
  scale: number,
  bounds: { width: number; height: number }
): { x: number; y: number } {
  if (scale <= 1) return { x: 0, y: 0 };
  const maxPanX = Math.max(0, (bounds.width * (scale - 1)) / 2);
  const maxPanY = Math.max(0, (bounds.height * (scale - 1)) / 2);
  return {
    x: Math.max(-maxPanX, Math.min(maxPanX, pan.x)),
    y: Math.max(-maxPanY, Math.min(maxPanY, pan.y)),
  };
}

export function isSwipeAllowed(scale: number): boolean {
  return scale <= 1;
}

export function useProductZoom(options: UseProductZoomOptions = {}) {
  const { resetKey, onSwipeLeft, onSwipeRight, onSwipeUp, onSwipeDown } = options;
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [targetEl, setTargetEl] = useState<HTMLDivElement | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const scaleRef = useRef(scale);
  useEffect(() => { scaleRef.current = scale; }, [scale]);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);
  const singleStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const prevPanRef = useRef({ x: 0, y: 0 });

  const resetZoom = useCallback(() => {
    setScale(1);
    setPan({ x: 0, y: 0 });
    prevPanRef.current = { x: 0, y: 0 };
    pointersRef.current.clear();
    pinchStartRef.current = null;
  }, []);

  useEffect(() => {
    resetZoom();
  }, [resetKey, resetZoom]);

  const getBounds = () => {
    const el = targetEl || containerRef.current;
    if (!el) return { width: 720, height: 520 };
    const rect = el.getBoundingClientRect();
    return { width: rect.width || 720, height: rect.height || 520 };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = Array.from(pointersRef.current.values());
    if (pts.length >= 2) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartRef.current = { dist: Math.max(1, d), scale };
      singleStartRef.current = null;
    } else if (pts.length === 1) {
      singleStartRef.current = { x: e.clientX, y: e.clientY, time: Date.now() };
      prevPanRef.current = { ...pan };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = Array.from(pointersRef.current.values());
    if (pts.length >= 2 && pinchStartRef.current) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const nextScale = computePinchScale(pinchStartRef.current.scale, pinchStartRef.current.dist, d);
      setScale(nextScale);
      setPan((p) => clampPan(p, nextScale, getBounds()));
    } else if (pts.length === 1 && singleStartRef.current) {
      if (scale > 1) {
        const dx = e.clientX - singleStartRef.current.x, dy = e.clientY - singleStartRef.current.y;
        setPan(clampPan({ x: prevPanRef.current.x + dx, y: prevPanRef.current.y + dy }, scale, getBounds()));
      }
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const wasSingle = pointersRef.current.size === 1 && !pinchStartRef.current;
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchStartRef.current = null;
    if (pointersRef.current.size === 0) singleStartRef.current = null;

    if (wasSingle && singleStartRef.current) {
      const now = Date.now(), elapsed = now - singleStartRef.current.time;
      const dx = e.clientX - singleStartRef.current.x, dy = e.clientY - singleStartRef.current.y;
      if (elapsed < 300 && Math.hypot(dx, dy) < 15) {
        const last = lastTapRef.current;
        if (last && now - last.time < 300 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 25) {
          const next = scale === 1 ? 2 : 1;
          setScale(next);
          if (next === 1) setPan({ x: 0, y: 0 });
          lastTapRef.current = null;
          return;
        }
        lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
      }
      if (isSwipeAllowed(scale)) {
        if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 40) {
          if (dx < 0) onSwipeLeft?.(); else onSwipeRight?.();
        } else if (Math.abs(dy) > 40) {
          if (dy < 0) onSwipeUp?.(); else onSwipeDown?.();
        }
      }
      singleStartRef.current = null;
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      setScale((prev) => clampScale(prev + 0.2));
    } else if (e.key === '-') {
      e.preventDefault();
      setScale((prev) => {
        const next = clampScale(prev - 0.2);
        if (next === 1) setPan({ x: 0, y: 0 });
        else setPan((p) => clampPan(p, next, getBounds()));
        return next;
      });
    }
  };

  const setRef = useCallback((el: HTMLDivElement | null) => {
    containerRef.current = el;
    setTargetEl(el);
  }, []);

  useEffect(() => {
    const el = targetEl || containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      setScale((prev) => {
        const next = clampScale(prev + delta);
        if (next === 1) setPan({ x: 0, y: 0 });
        else setPan((p) => clampPan(p, next, getBounds()));
        return next;
      });
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (scaleRef.current > 1 || (e.touches && e.touches.length > 1)) {
        if (e.cancelable) e.preventDefault();
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('touchmove', handleTouchMove);
    };
  }, [targetEl]);

  return {
    scale, pan, resetZoom, isZoomed: scale > 1, containerRef,
    wrapperProps: {
      ref: setRef,
      style: {
        transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
        transformOrigin: 'center center',
        touchAction: 'none' as const,
      },
      onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onKeyDown, tabIndex: 0,
    },
  };
}
