import React from "react";
import type { CareerScenario } from "@/data/careerScenarios";

export function CareerScenarios({ scenarios }: { scenarios: CareerScenario[] }) {
  return (
    <section className="career-section py-14 px-4 max-w-[1168px] mx-auto">
      <div className="text-center mb-8">
        <span className="inline-block px-3 py-1 rounded-xl bg-muted text-foreground text-xs font-bold mb-2 border border-border">
          시작 가이드
        </span>
        <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
          내게 맞는 활동 시작 방식
        </h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6" aria-label="코웨이 더좋은 공식대리점 활동 시나리오">
        {scenarios.map((scenario, index) => (
          <article key={`${scenario.tag}-${index}`} className="rounded-xl bg-background border border-border overflow-hidden shadow-[var(--shadow-subtle)] flex flex-col">
            <div className="w-full aspect-[4/3] overflow-hidden bg-muted">
              <img
                src={scenario.image}
                alt={scenario.alt}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <span className="text-xs text-muted-foreground block mb-1">{scenario.pre}</span>
                <h3 className="text-base font-bold text-foreground mb-2">{scenario.title}</h3>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed mb-4">{scenario.story}</p>
              </div>
              <div className="pt-3 border-t border-border">
                <span className="inline-block px-2.5 py-1 rounded-lg bg-muted text-foreground text-[11px] font-semibold">
                  {scenario.tag}
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
