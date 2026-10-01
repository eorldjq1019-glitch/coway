import React from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { defaultFaqKeywords } from "@/data/faqFallback";
import type { FaqFilterState } from "@/hooks/useFaqFilter";

export function FaqSection({ faq }: { faq: FaqFilterState }) {
  return (
    <section className="faq-section py-14 px-4 max-w-[1168px] mx-auto">
      <div className="text-center mb-8">
        <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
          자주 묻는 질문
        </h2>
      </div>

      <div className="faq-categories flex flex-wrap gap-2 justify-center mb-4" role="tablist" aria-label="FAQ 카테고리">
        {faq.faqCategories.map((category) => (
          <button
            key={category}
            type="button"
            role="tab"
            aria-selected={faq.faqCategory === category}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border border-border ${
              faq.faqCategory === category ? "bg-primary text-primary-foreground font-bold" : "bg-background text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => { faq.setFaqCategory(category); faq.setOpenFaq(null); }}
          >
            {category}
          </button>
        ))}
      </div>

      <div className="faq-keywords flex flex-wrap gap-2 justify-center mb-6" aria-label="추천 검색어">
        {defaultFaqKeywords.map((keyword) => (
          <button
            type="button"
            key={keyword}
            onClick={() => { faq.setFaqQuery(keyword); faq.setOpenFaq(null); }}
            className="text-xs text-muted-foreground hover:text-foreground bg-background border border-border px-2.5 py-1 rounded-lg cursor-pointer hover:bg-muted"
          >
            #{keyword}
          </button>
        ))}
      </div>

      <div className="max-w-[640px] mx-auto mb-6 relative">
        <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          value={faq.faqQuery}
          onChange={(event) => { faq.setFaqQuery(event.target.value); faq.setOpenFaq(null); }}
          placeholder="궁금한 내용을 검색해 보세요"
          aria-label="자주 묻는 질문 검색"
          className="w-full pl-10 pr-10 py-3 rounded-xl border border-border bg-background text-sm text-foreground outline-none focus:border-foreground"
        />
        {faq.faqQuery && (
          <button
            type="button"
            onClick={() => { faq.setFaqQuery(""); faq.setOpenFaq(null); }}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            aria-label="검색어 지우기"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <div className="max-w-[800px] mx-auto space-y-3">
        {faq.filteredFaqs.map(({ id, question, answer }) => {
          const isOpen = faq.openFaq === id;
          return (
            <div key={id} id={id} className="rounded-xl bg-background border border-border overflow-hidden shadow-[var(--shadow-subtle)]">
              <button
                type="button"
                onClick={() => faq.setOpenFaq(isOpen ? null : id)}
                className="w-full p-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                aria-expanded={isOpen}
                aria-controls={`faq-answer-${id}`}
              >
                <span className="font-bold text-sm sm:text-base text-foreground">Q. {question}</span>
                <ChevronDown size={18} className={`text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </button>
              {isOpen && (
                <div id={`faq-answer-${id}`} className="px-5 pb-5 text-xs sm:text-sm text-muted-foreground leading-relaxed border-t border-border pt-4">
                  {answer}
                </div>
              )}
            </div>
          );
        })}
        {faq.filteredFaqs.length === 0 && (
          <div className="text-center py-8 text-muted-foreground text-sm">
            <p>검색 결과가 없어요.</p>
            <span>다른 키워드로 다시 검색해 보세요.</span>
          </div>
        )}
      </div>
    </section>
  );
}
