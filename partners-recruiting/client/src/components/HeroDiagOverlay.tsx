import React, { useState, useEffect } from "react";

export interface HeroDiagOverlayProps {
  dvhSupported?: boolean;
  reducedMotion?: boolean;
  trackHeight?: number;
  stickyHeight?: number;
  innerHeight?: number;
  visualViewportHeight?: number;
  scrollY?: number;
  progress?: number;
  source?: "useScroll" | "fallback";
}

export function isDiagEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get("diag") === "1";
  } catch {
    return false;
  }
}

export function HeroDiagOverlay(props: HeroDiagOverlayProps) {
  const [copied, setCopied] = useState(false);
  const [liveStats, setLiveStats] = useState({
    scrollY: 0,
    innerHeight: 0,
    visualViewportHeight: 0,
  });

  const enabled = isDiagEnabled();

  useEffect(() => {
    if (!enabled) return;
    const update = () => {
      setLiveStats({
        scrollY: typeof window !== "undefined" ? Math.round(window.scrollY) : 0,
        innerHeight: typeof window !== "undefined" ? window.innerHeight : 0,
        visualViewportHeight:
          typeof window !== "undefined" && window.visualViewport
            ? Math.round(window.visualViewport.height)
            : 0,
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, [enabled]);

  if (!enabled) return null;

  const dvh = props.dvhSupported ?? (typeof CSS !== "undefined" && typeof CSS.supports === "function" ? CSS.supports("height", "100dvh") : false);
  const reduced = props.reducedMotion ?? false;
  const trackH = props.trackHeight ?? 0;
  const stickyH = props.stickyHeight ?? 0;
  const innerH = props.innerHeight ?? liveStats.innerHeight;
  const vvH = props.visualViewportHeight ?? liveStats.visualViewportHeight;
  const scrY = props.scrollY ?? liveStats.scrollY;
  const prog = props.progress ?? 0;
  const src = props.source ?? "useScroll";

  const diagData = {
    "dvh 지원": dvh ? "true" : "false",
    "reduced-motion": reduced ? "true" : "false",
    "트랙 높이": `${trackH}px`,
    "sticky 높이": `${stickyH}px`,
    "innerHeight": `${innerH}px`,
    "visualViewport 높이": `${vvH}px`,
    "scrollY": `${scrY}px`,
    "progress": prog.toFixed(3),
    "진행률 소스": src,
  };

  const handleCopy = () => {
    const text = Object.entries(diagData).map(([k, v]) => `${k}: ${v}`).join("\n");
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div
      id="hero-diag-overlay"
      data-testid="hero-diag-overlay"
      className="fixed top-2 left-2 right-2 z-50 p-3 bg-black/85 text-white text-xs rounded-lg shadow-xl font-mono backdrop-blur-sm pointer-events-auto border border-white/20 select-text"
    >
      <div className="flex items-center justify-between mb-2 pb-1 border-b border-white/20">
        <span className="font-bold text-emerald-400">Hero Sequence Diag (?diag=1)</span>
        <button
          type="button"
          onClick={handleCopy}
          className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white rounded text-[11px] font-semibold transition-colors"
        >
          {copied ? "복사됨!" : "진단값 복사"}
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1">
        <div><span className="text-gray-400">dvh 지원:</span> <span className={dvh ? "text-emerald-300" : "text-rose-300"}>{dvh ? "true" : "false"}</span></div>
        <div><span className="text-gray-400">reduced-motion:</span> <span>{reduced ? "true" : "false"}</span></div>
        <div><span className="text-gray-400">트랙 높이:</span> <span>{trackH}px</span></div>
        <div><span className="text-gray-400">sticky 높이:</span> <span>{stickyH}px</span></div>
        <div><span className="text-gray-400">innerHeight:</span> <span>{innerH}px</span></div>
        <div><span className="text-gray-400">visualViewport 높이:</span> <span>{vvH}px</span></div>
        <div><span className="text-gray-400">scrollY:</span> <span>{scrY}px</span></div>
        <div><span className="text-gray-400">progress:</span> <span className="text-amber-300 font-bold">{prog.toFixed(3)}</span></div>
        <div><span className="text-gray-400">진행률 소스:</span> <span className="text-sky-300 font-bold">{src}</span></div>
      </div>
    </div>
  );
}

export default HeroDiagOverlay;
