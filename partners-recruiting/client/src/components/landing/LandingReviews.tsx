import React, { useState, useEffect, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { LandingText } from "./LandingText";

export function LandingReviews() {
  const { data: testimonials, isLoading } = trpc.public.content.useQuery({ type: "testimonial" });
  const trackRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [inView, setInView] = useState(true);

  const list = testimonials || [];

  const handleScroll = useCallback((dir: number) => {
    const track = trackRef.current;
    if (!track) return;
    const cards = track.querySelectorAll<HTMLElement>(".rcard");
    const step = cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : track.clientWidth;
    const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (dir > 0 && atEnd) {
      track.scrollTo({ left: 0, behavior: reduce ? "auto" : "smooth" });
    } else {
      track.scrollBy({ left: dir * step, behavior: reduce ? "auto" : "smooth" });
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) setPaused(true);

    const track = trackRef.current;
    if (!track || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting);
    });
    observer.observe(track);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (paused || isHovered || !inView || list.length <= 1) return;
    const timer = setInterval(() => {
      handleScroll(1);
    }, 3500);
    return () => clearInterval(timer);
  }, [paused, isHovered, inView, list.length, handleScroll]);

  if (isLoading || !list || list.length === 0) return null;

  return (
    <section className="rv" id="reviews" aria-labelledby="rvTitle">
      <div className="rv__head">
        <div>
          <h2 className="ch__t" id="rvTitle"><LandingText k="reviews.title" /></h2>
          <p className="ch__d"><LandingText k="reviews.desc" /></p>
        </div>
        <div className="rv__ctl">
          <button type="button" className="rv__btn" id="rvPrev" onClick={() => handleScroll(-1)} aria-label="이전 후기">‹</button>
          <button type="button" className="rv__btn" id="rvPause" onClick={() => setPaused((p) => !p)} aria-label={paused ? "자동 넘김 다시 켜기" : "자동 넘김 멈추기"}>
            {paused ? (
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M4 2.5v9l7.5-4.5z" fill="#1B1C1F" /></svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect x="3" y="2" width="3" height="10" rx="1" fill="#1B1C1F" /><rect x="8" y="2" width="3" height="10" rx="1" fill="#1B1C1F" /></svg>
            )}
          </button>
          <button type="button" className="rv__btn" id="rvNext" onClick={() => handleScroll(1)} aria-label="다음 후기">›</button>
        </div>
      </div>
      <div
        className="rv__track"
        id="rvTrack"
        ref={trackRef}
        role="region"
        aria-roledescription="carousel"
        aria-label="활동 후기 — 자동으로 넘어가요. 손가락이나 마우스를 올리면 멈춰요."
        tabIndex={0}
        onPointerEnter={() => setIsHovered(true)}
        onPointerLeave={() => setIsHovered(false)}
        onFocus={() => setIsHovered(true)}
        onBlur={() => setIsHovered(false)}
      >
        {list.map((r, i) => (
          <article key={r.id || i} className="rcard" aria-roledescription="slide" aria-label={`${i + 1} / ${list.length}`}>
            <div className="rcard__top">
              <span className="rcard__tag">{r.category || "활동 후기"}</span>
            </div>
            <q>{r.quote || r.body || r.summary}</q>
            <div className="rcard__who">
              <span className="rcard__av" aria-hidden="true">💬</span>
              <span>
                <b>{r.name || r.title}</b>
                {r.role && <small>{r.role}</small>}
              </span>
            </div>
            {r.asOf && (
              <small className="rcard__asof" style={{ display: "block", marginTop: "6px", fontSize: "11px", color: "var(--muted)" }}>
                기준: {r.asOf}
              </small>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
export default LandingReviews;
