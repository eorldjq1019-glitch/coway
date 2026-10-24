import React, { useEffect, useState } from "react";
import { Link } from "wouter";

interface ConsultBarProps {
  heroTargetId?: string;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === "textarea" || tag === "select") return true;
  if (tag === "input") {
    const type = (target as HTMLInputElement).type?.toLowerCase();
    if (type === "checkbox" || type === "radio" || type === "button" || type === "submit" || type === "reset" || type === "image") {
      return false;
    }
    return true;
  }
  return false;
}

export function ConsultBar({ heroTargetId = "hero-cta" }: ConsultBarProps) {
  const [heroOutOfView, setHeroOutOfView] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    const target = document.getElementById(heroTargetId);
    if (!target) {
      setHeroOutOfView(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setHeroOutOfView(!entry.isIntersecting);
      },
      { threshold: 0.1 }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [heroTargetId]);

  useEffect(() => {
    function handleFocusIn(e: FocusEvent) {
      if (isEditableElement(e.target)) {
        setIsEditing(true);
      }
    }

    function handleFocusOut(e: FocusEvent) {
      if (isEditableElement(e.target)) {
        setIsEditing(false);
      }
    }

    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("focusout", handleFocusOut);
    return () => {
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("focusout", handleFocusOut);
    };
  }, []);

  const visible = heroOutOfView && !isEditing;

  if (!visible) return null;

  return (
    <div
      className="fixed left-4 right-4 z-50 max-w-[560px] mx-auto transition-all duration-300 ease-out"
      style={{ bottom: "calc(16px + env(safe-area-inset-bottom))" }}
      role="region"
      aria-label="상담 신청 빠른 실행"
    >
      <div className="h-14 px-5 bg-card border border-border rounded-[28px] shadow-[var(--shadow-md)] flex items-center justify-between gap-3">
        <div className="text-xs text-foreground font-medium leading-tight">
          <span className="font-bold block">궁금한 점이 있으신가요?</span>
          <span className="text-muted-foreground">부담 없이 상담 신청해 보세요</span>
        </div>
        <Link
          href="/apply"
          className="rainbow-outline px-4 py-2 text-xs font-bold text-foreground no-underline hover:opacity-90 flex-shrink-0 min-h-[44px] min-w-[44px] inline-flex items-center justify-center"
        >
          신청하기
        </Link>
      </div>
    </div>
  );
}

export default ConsultBar;
