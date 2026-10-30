import { useEffect, useRef } from "react";

export function useDragScroll() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let x0: number | null = null;
    let s0 = 0;
    let moved = false;

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x0 = e.clientX;
      s0 = el.scrollLeft;
      moved = false;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (x0 === null) return;
      const d = e.clientX - x0;
      if (Math.abs(d) > 4) moved = true;
      el.scrollLeft = s0 - d;
    };

    const handlePointerUp = () => {
      x0 = null;
    };

    const handleClickCapture = (e: MouseEvent) => {
      if (moved) {
        e.stopPropagation();
        e.preventDefault();
        moved = false;
      }
    };

    el.addEventListener("pointerdown", handlePointerDown);
    el.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    el.addEventListener("click", handleClickCapture, true);

    return () => {
      el.removeEventListener("pointerdown", handlePointerDown);
      el.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      el.removeEventListener("click", handleClickCapture, true);
    };
  }, []);

  return ref;
}
