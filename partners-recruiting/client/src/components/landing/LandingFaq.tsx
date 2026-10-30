import React from "react";
import { trpc } from "@/lib/trpc";
import { useFaqFilter, type FaqSource } from "@/hooks/useFaqFilter";
import { LandingText } from "./LandingText";

export function LandingFaq() {
  const { data: faqData } = trpc.public.content.useQuery({ type: "faq" });
  const faq = useFaqFilter(faqData as FaqSource[] | undefined);

  return (
    <section className="ch" id="faq" aria-labelledby="faqTitle">
      <div className="ch__side">
        <div className="ch__ico" aria-hidden="true">💬</div>
        <h2 className="ch__t" id="faqTitle"><LandingText k="faq.title" /></h2>
        <p className="ch__d"><LandingText k="faq.desc" /></p>
      </div>
      <div className="ch__body">
        <div className="faq-chips" role="group" aria-label="질문 분류">
          {faq.faqCategories.map((category) => (
            <button
              key={category}
              type="button"
              className="chip"
              aria-pressed={faq.faqCategory === category}
              onClick={() => faq.setFaqCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>
        <div className="faq">
          {faq.filteredFaqs.map((item) => (
            <details key={item.id} data-cat={item.category}>
              <summary>{item.question}</summary>
              <div className="a">{item.answer}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
export default LandingFaq;
