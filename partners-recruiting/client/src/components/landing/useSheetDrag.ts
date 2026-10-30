import { useEffect, useRef } from "react";

export function useSheetDrag(
  sheetRef: React.RefObject<HTMLElement | null>,
  onClose: () => void
) {
  const grabRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grab = grabRef.current;
    const sheet = sheetRef.current;
    if (!grab || !sheet) return;

    let y0: number | null = null;

    const handlePointerDown = (e: PointerEvent) => {
      y0 = e.clientY;
      try {
        grab.setPointerCapture(e.pointerId);
      } catch {
        // pointer capture fallback in test environments
      }
      sheet.classList.add("is-drag");
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (y0 === null) return;
      const dy = Math.max(0, e.clientY - y0);
      sheet.style.setProperty("--drag", `${dy}px`);
    };

    const handlePointerEnd = (e: PointerEvent) => {
      if (y0 === null) return;
      const dy = e.clientY - y0;
      y0 = null;
      sheet.classList.remove("is-drag");
      if (dy > 100) {
        onClose();
      } else {
        sheet.style.removeProperty("--drag");
      }
    };

    grab.addEventListener("pointerdown", handlePointerDown);
    grab.addEventListener("pointermove", handlePointerMove);
    grab.addEventListener("pointerup", handlePointerEnd);
    grab.addEventListener("pointercancel", handlePointerEnd);

    return () => {
      grab.removeEventListener("pointerdown", handlePointerDown);
      grab.removeEventListener("pointermove", handlePointerMove);
      grab.removeEventListener("pointerup", handlePointerEnd);
      grab.removeEventListener("pointercancel", handlePointerEnd);
    };
  }, [sheetRef, onClose]);

  return grabRef;
}
