import React, { useEffect, useState } from "react";
import { LandingText } from "../landing/LandingText";
import { LandingKakaoFloat } from "../landing/LandingKakaoFloat";

export interface V2BarProps {
  onInquiry: () => void;
}

function isTyping(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  const tag = t.tagName.toLowerCase();
  if (tag === "textarea" || tag === "select") return true;
  if (tag !== "input") return false;
  const type = (t as HTMLInputElement).type?.toLowerCase();
  return !["checkbox", "radio", "button", "submit", "reset", "image"].includes(type);
}

/** /v2 하단 고정 문의 띠 + 카톡 버튼. 띠 실제 높이를 --bar-h 로 넘겨 카톡 버튼이 가리지 않게 */
export function V2Bar({ onInquiry }: V2BarProps) {
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const on = (e: FocusEvent) => { if (isTyping(e.target)) setEditing(true); };
    const off = (e: FocusEvent) => { if (isTyping(e.target)) setEditing(false); };
    document.addEventListener("focusin", on);
    document.addEventListener("focusout", off);
    return () => { document.removeEventListener("focusin", on); document.removeEventListener("focusout", off); };
  }, []);

  useEffect(() => {
    if (editing || typeof ResizeObserver === "undefined") return;
    const bar = document.getElementById("v2Bar");
    if (!bar) return;
    const root = document.documentElement;
    const setH = () => root.style.setProperty("--bar-h", `${bar.offsetHeight}px`);
    setH();
    const ro = new ResizeObserver(setH);
    ro.observe(bar);
    return () => { ro.disconnect(); root.style.removeProperty("--bar-h"); };
  }, [editing]);

  if (editing) return null;
  return (
    <>
      <a
        className="v2-bar"
        id="v2Bar"
        href="#inquiry"
        data-sheet
        data-ev="cta_bar"
        onClick={(e) => { e.preventDefault(); onInquiry(); }}
      >
        <span className="v2-bar__sub"><LandingText k="bar.sub" /></span>
        <span className="v2-bar__main"><LandingText k="bar.main" /></span>
      </a>
      <LandingKakaoFloat />
    </>
  );
}
export default V2Bar;
