import React from "react";
import { trpc } from "@/lib/trpc";

export function TestimonialCards() {
  const { data: testimonials, isLoading } = trpc.public.content.useQuery({ type: "testimonial" });

  if (isLoading) {
    return null;
  }

  if (!testimonials || testimonials.length === 0) {
    return (
      <section className="py-14 px-4 max-w-[1168px] mx-auto" aria-label="공식대리점 생생 후기">
        <div className="text-center mb-6">
          <span className="inline-block px-3 py-1 rounded-full bg-[#e8f1ff] text-foreground text-xs font-bold mb-2">
            REAL STORY
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
            함께 활동하는 세컨드잡 회원들의 생생한 후기
          </h2>
        </div>
        <div className="rounded-[24px] bg-white border border-[oklab(0_0_0/0.06)] p-8 text-center shadow-[var(--shadow-subtle)]">
          <p className="text-sm text-[#797979] m-0">
            공식대리점 활동 후기가 등록되면 이곳에서 생생한 이야기를 확인하실 수 있습니다.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="py-14 px-4 max-w-[1168px] mx-auto" aria-label="공식대리점 생생 후기">
      <div className="text-center mb-8">
        <span className="inline-block px-3 py-1 rounded-full bg-[#e8f1ff] text-foreground text-xs font-bold mb-2">
          REAL STORY
        </span>
        <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
          함께 활동하는 세컨드잡 회원들의 생생한 후기
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {testimonials.map((item) => (
          <article
            className="rounded-[24px] bg-white border border-[oklab(0_0_0/0.06)] p-6 shadow-[var(--shadow-subtle)] flex flex-col justify-between"
            key={item.id}
          >
            <div>
              <div className="flex items-center justify-between text-xs text-[#797979] mb-3">
                <span className="font-semibold text-foreground">{item.name || item.title}</span>
                {item.asOf && <span>기준: {item.asOf}</span>}
              </div>
              <blockquote className="text-base font-medium text-foreground leading-snug line-clamp-2 m-0">
                "{item.quote || item.body || item.summary}"
              </blockquote>
            </div>
            {item.role && (
              <p className="text-xs text-[#797979] mt-4 mb-0">
                {item.role}
              </p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export default TestimonialCards;
