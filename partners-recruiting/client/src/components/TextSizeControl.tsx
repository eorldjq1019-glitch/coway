import React, { useState, useEffect, useRef } from "react";
import { Minus, Plus } from "lucide-react";
import { useTextScale } from "@/hooks/useTextScale";

export function TextSizeControl() {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { increase, decrease, canIncrease, canDecrease } = useTextScale();

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    }

    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-label="글자 크기 조절"
        className="w-8 h-8 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[12px] font-bold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer border border-border bg-background"
      >
        Aa
      </button>

      {isOpen && (
        <div
          role="region"
          aria-label="글자 크기 설정"
          className="absolute right-0 top-full mt-2 bg-card rounded-2xl p-1.5 shadow-[var(--shadow-md)] border border-border flex items-center gap-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 whitespace-nowrap"
        >
          <button
            type="button"
            onClick={decrease}
            disabled={!canDecrease}
            aria-label="글자 크기 줄이기"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <Minus size={14} />
          </button>
          <span
            className="text-xs font-bold text-foreground px-1 select-none"
            aria-hidden="true"
          >
            가
          </span>
          <button
            type="button"
            onClick={increase}
            disabled={!canIncrease}
            aria-label="글자 크기 키우기"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <Plus size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

export default TextSizeControl;
