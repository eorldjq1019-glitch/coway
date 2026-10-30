import React from "react";

export function useFooterVisibility(rootRef: React.RefObject<HTMLElement | null>, sim: React.MutableRefObject<{ visible: boolean; start: number }>) {
  const [play, setPlay] = React.useState(false);
  const [reduced, setReduced] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    on();
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);

  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const s = sim.current;
    if (typeof IntersectionObserver === "undefined") {
      s.visible = true;
      setPlay(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          s.visible = e.isIntersecting;
          if (e.isIntersecting && e.intersectionRatio > 0.12) setPlay(true);
        }
      },
      { threshold: [0, 0.12, 0.3] },
    );
    io.observe(root);
    return () => io.disconnect();
  }, [rootRef, sim]);

  React.useEffect(() => {
    if (play && !sim.current.start) sim.current.start = performance.now();
  }, [play, sim]);

  return { play, reduced };
}
