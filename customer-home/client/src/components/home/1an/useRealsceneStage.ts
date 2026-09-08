import { useState, useEffect, useRef } from "react";

const vw = () => (typeof window !== "undefined" ? window.innerWidth : 375);
const vh = () => (typeof window !== "undefined" ? window.innerHeight : 812);

/**
 * 실사 뷰의 무대 크기 측정 · 가로모드 감지 · 스와이프 힌트 노출.
 * 화면 컴포넌트가 200줄을 넘어 측정 책임만 여기로 뗐다(동작 변경 없음).
 */
export function useRealsceneStage() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const foregroundRef = useRef<HTMLDivElement | null>(null);
  const [stageBox, setStageBox] = useState(() => ({ width: vw(), height: vh() }));
  const [containBox, setContainBox] = useState(() => ({ width: vw(), height: vh() }));
  const [measured, setMeasured] = useState(false);
  const [showSwipeHint, setShowSwipeHint] = useState(() => {
    try { return typeof window !== "undefined" && !sessionStorage.getItem("coway_realscene_swipe_hint_seen"); } catch { return true; }
  });
  const [isLandscape, setIsLandscape] = useState(() => {
    try { return typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(min-aspect-ratio: 1/1)").matches; } catch { return false; }
  });

  useEffect(() => {
    const update = () => {
      if (stageRef.current) {
        const r = stageRef.current.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) { setStageBox({ width: Math.round(r.width), height: Math.round(r.height) }); setMeasured(true); }
      }
      if (foregroundRef.current) {
        const r = foregroundRef.current.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) setContainBox({ width: Math.round(r.width), height: Math.round(r.height) });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    if (stageRef.current) ro.observe(stageRef.current);
    if (foregroundRef.current) ro.observe(foregroundRef.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!showSwipeHint) return;
    const timer = setTimeout(() => {
      setShowSwipeHint(false);
      try { sessionStorage.setItem("coway_realscene_swipe_hint_seen", "1"); } catch {}
    }, 3500);
    return () => clearTimeout(timer);
  }, [showSwipeHint]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mql = window.matchMedia("(min-aspect-ratio: 1/1)");
    const onChange = (e: MediaQueryListEvent) => setIsLandscape(e.matches);
    setIsLandscape(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return { stageRef, foregroundRef, stageBox, containBox, measured, showSwipeHint, isLandscape };
}
