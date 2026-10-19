import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Link } from "wouter";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ribbonLayout, snapToCard, calcPointerMove, DragState } from "./ribbonMath";
import { HOME_BOTTOM_TEXT } from "./homeBottomTexts";
import { useInViewAutoplay } from "./useInViewAutoplay";
import { PriceDisclosureLine } from "../PriceDisclosureLine";

export interface RibbonItem {
  id: string;
  name: string;
  imageUrl: string;
  monthlyFeeFormatted: string | null;
  linkUrl: string;
  disclosure?: any | null;
}

const CARD_W = 160;

export function HomeRibbon({ items }: { items: RibbonItem[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [rotationAngle, setRotationAngle] = useState(0);
  const [isLowSpecOrReduced, setIsLowSpecOrReduced] = useState(false);
  const dragRef = useRef<DragState>({ x: 0, y: 0, angle: 0, active: false, captured: false });
  const didDragRef = useRef(false);

  const count = items.length;
  const { radius, angleStep } = useMemo(() => ribbonLayout(count, CARD_W), [count]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lowSpec = (navigator.hardwareConcurrency || 4) <= 4;
    setIsLowSpecOrReduced(reduced || lowSpec);
  }, []);

  const handleNext = useCallback(() => setRotationAngle((p) => p - angleStep), [angleStep]);
  const handlePrev = useCallback(() => setRotationAngle((p) => p + angleStep), [angleStep]);

  const { handleUserInteraction } = useInViewAutoplay(containerRef, { totalSlides: count, intervalMs: 5000, onNext: handleNext });

  const onPointerDown = (e: React.PointerEvent) => {
    dragRef.current = { x: e.clientX, y: e.clientY, angle: rotationAngle, active: true, captured: false };
    didDragRef.current = false;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const res = calcPointerMove(e, dragRef.current, CARD_W, angleStep);
    if (res.abort) { dragRef.current.active = false; return; }
    if (res.shouldCapture) {
      dragRef.current.captured = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      handleUserInteraction();
    }
    if (dragRef.current.captured) {
      didDragRef.current = true;
      setRotationAngle(res.angle);
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    if (dragRef.current.captured) {
      try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
    }
    dragRef.current.active = false;
    dragRef.current.captured = false;
    setRotationAngle((prev) => snapToCard(prev, count));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      handleUserInteraction();
      if (e.key === "ArrowLeft") handlePrev(); else handleNext();
    }
  };

  if (count === 0) return null;

  if (isLowSpecOrReduced) {
    return (
      <div className="w-full overflow-x-auto pb-4 pt-2 scrollbar-none flex gap-4 snap-x snap-mandatory">
        {items.map((item) => (
          <Link
            key={item.id}
            href={item.linkUrl}
            className="snap-start shrink-0 w-[160px] bg-card border border-border rounded-xl p-3 shadow-sm hover:border-primary/50 transition-colors flex flex-col justify-between"
          >
            <div className="w-full aspect-square bg-muted/20 rounded-lg overflow-hidden mb-2">
              <img src={item.imageUrl} alt={item.name} width={160} height={160} loading="lazy" decoding="async" className="w-full h-full object-cover" />
            </div>
            <div>
              <p className="text-xs font-bold text-foreground line-clamp-1">{item.name}</p>
              {item.monthlyFeeFormatted && (
                <p className="text-xs text-primary font-semibold mt-1">
                  {HOME_BOTTOM_TEXT.perMonthPrefix}{item.monthlyFeeFormatted}{HOME_BOTTOM_TEXT.wonSuffix}
                </p>
              )}
              {item.disclosure && <PriceDisclosureLine disclosure={item.disclosure} compact />}
            </div>
          </Link>
        ))}
      </div>
    );
  }

  const activeIndex = ((Math.round(-rotationAngle / angleStep) % count) + count) % count;

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className="relative w-full py-8 overflow-hidden select-none outline-none focus:ring-1 focus:ring-primary/40 rounded-xl bg-background"
      style={{ touchAction: "pan-y" }}
      aria-roledescription="carousel"
    >
      <div
        className="w-full h-[260px] flex items-center justify-center cursor-grab active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ perspective: "1350px" }}
      >
        <div
          className="relative w-[160px] h-[220px] transition-transform duration-300 ease-out"
          style={{ transformStyle: "preserve-3d", transform: `rotateY(${rotationAngle}deg)` }}
        >
          {items.map((item, idx) => {
            const cardAngle = idx * angleStep;
            const relAngle = ((cardAngle + rotationAngle) % 360 + 360) % 360;
            const isFacing = relAngle < 90 || relAngle > 270;
            const isCenter = idx === activeIndex;
            return (
              <div
                key={item.id}
                className="absolute inset-0 bg-card border border-border rounded-xl p-3 shadow-md flex flex-col justify-between"
                style={{
                  transform: `rotateY(${cardAngle}deg) translateZ(${radius}px)`,
                  pointerEvents: isFacing ? "auto" : "none",
                  backfaceVisibility: "hidden",
                }}
                aria-label={idx === activeIndex ? HOME_BOTTOM_TEXT.ribbonCardAria(idx + 1, count, item.name) : undefined}
              >
                <div className="w-full aspect-square bg-muted/20 rounded-lg overflow-hidden mb-2">
                  <img src={item.imageUrl} alt={item.name} width={160} height={160} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                </div>
                <div className="flex flex-col gap-0.5">
                  <h3 className="text-xs font-bold text-foreground line-clamp-1">{item.name}</h3>
                  {item.monthlyFeeFormatted && (
                    <p className="text-xs text-primary font-semibold">
                      {HOME_BOTTOM_TEXT.perMonthPrefix}{item.monthlyFeeFormatted}{HOME_BOTTOM_TEXT.wonSuffix}
                    </p>
                  )}
                  {item.disclosure && <PriceDisclosureLine disclosure={item.disclosure} compact />}
                  <Link
                    href={item.linkUrl}
                    onClick={(e) => { if (didDragRef.current) e.preventDefault(); }}
                    tabIndex={isCenter ? 0 : -1}
                    aria-hidden={isCenter ? undefined : true}
                    style={{ pointerEvents: isCenter ? "auto" : "none" }}
                    className="mt-1 text-[11px] text-muted-foreground hover:text-foreground underline flex items-center justify-center py-1"
                  >
                    {HOME_BOTTOM_TEXT.detailView}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex items-center justify-center gap-4 mt-2">
        <button
          type="button"
          onClick={() => { handleUserInteraction(); handlePrev(); }}
          className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-full border border-border bg-card flex items-center justify-center text-foreground hover:bg-muted/50 transition-colors shadow-sm"
          aria-label={HOME_BOTTOM_TEXT.prevCard}
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => { handleUserInteraction(); handleNext(); }}
          className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-full border border-border bg-card flex items-center justify-center text-foreground hover:bg-muted/50 transition-colors shadow-sm"
          aria-label={HOME_BOTTOM_TEXT.nextCard}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

export default HomeRibbon;
