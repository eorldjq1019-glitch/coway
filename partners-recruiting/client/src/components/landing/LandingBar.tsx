import React, { useEffect, useState } from "react";
import { LandingText } from "./LandingText";
import { LandingKakaoFloat } from "./LandingKakaoFloat";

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
  const [isToTopOn, setIsToTopOn] = useState(false);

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

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const mh = document.querySelector(".mh");
    if (!mh) return;

    const observer = new IntersectionObserver(([entry]) => {
      setIsToTopOn(!entry.isIntersecting);
    });
    observer.observe(mh);

    return () => {
      observer.disconnect();
    };
  }, []);

  // 하단 바 실제 높이 → --bar-h (글자 줄바꿈·safe-area 로 바가 커져도 카톡·맨 위로 버튼이 가리지 않게, PL-KK1)
  useEffect(() => {
    if (isEditing || typeof ResizeObserver === "undefined") return;
    const bar = document.getElementById("bar");
    if (!bar) return;
    const root = document.documentElement;
    const setH = () => root.style.setProperty("--bar-h", `${bar.offsetHeight}px`);
    setH();
    const ro = new ResizeObserver(setH);
    ro.observe(bar);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--bar-h");
    };
  }, [isEditing]);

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
            href="#inquiry"
            data-sheet
            data-ev="cta_bar"
            onClick={handleClick}
          >
            <span className="bar__sub"><LandingText k="bar.sub" /></span>
            <span className="bar__main"><LandingText k="bar.main" /></span>
          </a>
          <a
            className={`top${isToTopOn ? " is-on" : ""}`}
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
          <LandingKakaoFloat />
        </>
      )}
    </>
  );
}
export default LandingBar;
