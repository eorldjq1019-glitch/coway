import React, { useEffect, useState } from "react";

export interface LandingBarProps {
  onInquiry?: () => void;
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

export function LandingBar({ onInquiry }: LandingBarProps) {
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    function handleFocusIn(e: FocusEvent) {
      if (isEditableElement(e.target)) setIsEditing(true);
    }
    function handleFocusOut(e: FocusEvent) {
      if (isEditableElement(e.target)) setIsEditing(false);
    }
    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("focusout", handleFocusOut);
    return () => {
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("focusout", handleFocusOut);
    };
  }, []);

  const handleClick = (e: React.MouseEvent) => {
    if (onInquiry) {
      e.preventDefault();
      onInquiry();
    }
  };

  const handleToTop = (e: React.MouseEvent) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <div className="bar-space" aria-hidden="true"></div>
      {!isEditing && (
        <>
          <a
            className="bar"
            id="bar"
            href="#apply"
            data-sheet
            data-ev="cta_bar"
            onClick={handleClick}
          >
            <span className="bar__sub">가입비 0원 · 상담 무료 · 문의만으로 가입되지 않아요</span>
            <span className="bar__main">신청 문의하기</span>
          </a>
          <a
            className="top"
            id="toTop"
            href="#top"
            aria-label="맨 위로"
            onClick={handleToTop}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="M3 10l5-5 5 5"
                fill="none"
                stroke="#1B1C1F"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>
        </>
      )}
    </>
  );
}
