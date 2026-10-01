// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useFaqFilter } from "./useFaqFilter";
import { fallbackFaqs } from "@/data/faqFallback";

describe("useFaqFilter", () => {
  it("입력 undefined 시 faqs가 fallbackFaqs와 같고 faqCategories[0]이 '전체'이다", () => {
    const { result } = renderHook(() => useFaqFilter(undefined));
    expect(result.current.faqs).toEqual(fallbackFaqs);
    expect(result.current.faqCategories[0]).toBe("전체");
  });

  it("서버 데이터 3개 입력 시 필드가 정상 변환된다", () => {
    const mockFaqs = [
      { id: 1, category: "가입", question: "Q1", answer: "A1" },
      { id: 2, question: "Q2", body: "B2" },
      { id: 3, title: "T3", summary: "S3" },
    ];
    const { result } = renderHook(() => useFaqFilter(mockFaqs));

    expect(result.current.faqs[0]).toEqual({
      id: "1",
      category: "가입",
      question: "Q1",
      answer: "A1",
    });
    expect(result.current.faqs[1]).toEqual({
      id: "2",
      category: "지원",
      question: "Q2",
      answer: "B2",
    });
    expect(result.current.faqs[2]).toEqual({
      id: "3",
      category: "지원",
      question: "T3",
      answer: "S3",
    });
  });

  it("setFaqCategory('가입') 호출 시 해당 카테고리만 필터링된다", () => {
    const mockFaqs = [
      { id: 1, category: "가입", question: "Q1", answer: "A1" },
      { id: 2, category: "정산", question: "Q2", answer: "A2" },
    ];
    const { result } = renderHook(() => useFaqFilter(mockFaqs));

    act(() => {
      result.current.setFaqCategory("가입");
    });

    expect(result.current.filteredFaqs).toHaveLength(1);
    expect(result.current.filteredFaqs[0]?.category).toBe("가입");
  });

  it("setFaqQuery(' q2 ') 호출 시 대소문자 및 앞뒤 공백을 무시하고 검색된다", () => {
    const mockFaqs = [
      { id: 1, category: "가입", question: "Q1", answer: "A1" },
      { id: 2, category: "지원", question: "Q2", answer: "B2" },
    ];
    const { result } = renderHook(() => useFaqFilter(mockFaqs));

    act(() => {
      result.current.setFaqQuery(" q2 ");
    });

    expect(result.current.filteredFaqs).toHaveLength(1);
    expect(result.current.filteredFaqs[0]?.id).toBe("2");
  });

  it("검색 결과가 없으면 빈 배열을 반환한다", () => {
    const mockFaqs = [
      { id: 1, category: "가입", question: "Q1", answer: "A1" },
    ];
    const { result } = renderHook(() => useFaqFilter(mockFaqs));

    act(() => {
      result.current.setFaqQuery("notfound");
    });

    expect(result.current.filteredFaqs).toEqual([]);
  });
});
