import React from "react";
import { STORE_FAQ, STORE_FAQ_NOTE, STORE_FAQ_TITLE } from "../storeFaq";

export function HomeFaqSection() {
  return (
    <section className="mt-10 border-t border-border/60 pt-8 mb-12">
      <h2 className="text-lg font-bold text-foreground mt-8 mb-4">
        {STORE_FAQ_TITLE}
      </h2>
      <div className="space-y-4">
        {STORE_FAQ.map((item, idx) => (
          <details key={idx} className="rounded-lg bg-muted/40 p-4">
            <summary className="text-sm font-semibold text-foreground cursor-pointer select-none">
              {item.q}
            </summary>
            <div className="mt-2 text-sm text-muted-foreground space-y-2">
              <p>{item.a}</p>
              <div>
                <a
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-muted-foreground/80 underline hover:text-foreground inline-block"
                >
                  출처: 코웨이 공식 FAQ — {item.sourceLabel}
                </a>
              </div>
            </div>
          </details>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        {STORE_FAQ_NOTE}
      </p>
    </section>
  );
}

export default HomeFaqSection;
