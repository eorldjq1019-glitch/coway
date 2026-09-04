import React from "react";
import { Quote } from "lucide-react";
import { trpc } from "@/lib/trpc";

export function TestimonialCards() {
  const { data: testimonials, isLoading } = trpc.public.content.useQuery({ type: "testimonial" });

  if (isLoading || !testimonials || testimonials.length === 0) {
    return null;
  }

  return (
    <section className="testimonials-section section-pad" aria-label="파트너스 생생 후기">
      <div className="testimonials-header">
        <p className="eyeline">REAL STORY</p>
        <h2 className="section-title">함께 활동하는<br /><strong>파트너들의 생생한 후기</strong></h2>
      </div>

      <div className="testimonials-grid" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {testimonials.map((item) => (
          <article className="testimonial-card" key={item.id} style={{ background: "#ffffff", borderRadius: 16, padding: "20px 18px", border: "1px solid #e5e7eb", boxShadow: "0 2px 8px rgba(0,0,0,0.03)" }}>
            <Quote className="quote-icon" size={20} style={{ color: "#28a9df", marginBottom: 8 }} aria-hidden="true" />
            <blockquote className="testimonial-quote" style={{ fontSize: 15, lineHeight: 1.6, color: "#1f2937", margin: "0 0 12px 0" }}>
              "{item.quote || item.body || item.summary}"
            </blockquote>
            <div className="testimonial-author" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#6b7280" }}>
              <strong style={{ color: "#111827" }}>{item.name || item.title}</strong>
              {item.role && <span>{item.role}</span>}
              {item.asOf && <small className="testimonial-asof" style={{ marginLeft: "auto", fontSize: 11, color: "#9ca3af" }}>기준: {item.asOf}</small>}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default TestimonialCards;
