import { useState, useMemo } from "react";
import { fallbackFaqs } from "@/data/faqFallback";

export interface FaqSource {
  id: string | number;
  category?: string | null;
  question?: string | null;
  title?: string | null;
  answer?: string | null;
  body?: string | null;
  summary?: string | null;
  [key: string]: unknown;
}

export function useFaqFilter(data: FaqSource[] | undefined) {
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [faqQuery, setFaqQuery] = useState("");
  const [faqCategory, setFaqCategory] = useState("전체");

  const faqs = useMemo(() => {
    if (data && data.length > 0) {
      return data.map((item) => ({
        id: String(item.id),
        category: item.category || "지원",
        question: (item.question || item.title || "") as string,
        answer: (item.answer || item.body || item.summary || "") as string,
      }));
    }
    return fallbackFaqs;
  }, [data]);

  const faqCategories = useMemo(() => {
    const cats = new Set<string>(["전체"]);
    for (const f of faqs) {
      if (f.category) cats.add(f.category);
    }
    return Array.from(cats);
  }, [faqs]);

  const normalizedFaqQuery = faqQuery.trim().toLowerCase();
  const filteredFaqs = faqs.filter(
    ({ category, question, answer }) =>
      (faqCategory === "전체" || category === faqCategory) &&
      `${question} ${answer}`.toLowerCase().includes(normalizedFaqQuery)
  );

  return {
    faqs,
    faqCategories,
    filteredFaqs,
    openFaq,
    setOpenFaq,
    faqQuery,
    setFaqQuery,
    faqCategory,
    setFaqCategory,
  };
}

export type FaqFilterState = ReturnType<typeof useFaqFilter>;
