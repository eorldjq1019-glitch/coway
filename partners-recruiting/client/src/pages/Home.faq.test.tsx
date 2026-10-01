import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/react";
import Home from "./Home";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      heroSlides: {
        useQuery: () => ({
          data: [
            {
              eyebrow: "코웨이 공식 세컨드잡 모집",
              headline: "상담만 연결해도 쌓이는 수수료",
              statLine: "초기 비용 0원, 자유로운 일정으로 시작하는 프리랜서 세컨드잡 회원",
            },
          ],
          isError: false,
          error: null,
        }),
      },
      config: {
        useQuery: () => ({
          data: {
            commission: null,
            businessInfo: null,
            kakaoChannelUrl: null,
          },
          isError: false,
          error: null,
        }),
      },
      careerCards: {
        useQuery: () => ({
          data: [],
          isError: false,
          error: null,
        }),
      },
      content: {
        useQuery: () => ({
          data: [],
          isError: false,
          error: null,
        }),
      },
      track: {
        useMutation: () => ({
          mutate: vi.fn(),
        }),
      },
    },
  },
}));

vi.mock("@/components/PageTransition", () => ({
  usePageEntrance: () => false,
  useTabPageTransition: () => ({ isLeaving: false, navigateWithTransition: vi.fn() }),
}));

vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal<typeof import("framer-motion")>();
  const mockProgress = actual.motionValue(0);
  return {
    ...actual,
    useScroll: () => ({
      scrollYProgress: mockProgress,
    }),
  };
});

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({}),
  getVisitorId: () => "test-visitor-id",
}));

describe("Home FAQ Section Interactive Tests", () => {
  afterEach(() => {
    cleanup();
  });

  it("button[aria-controls^='faq-answer-'] 첫 번째를 클릭하면 aria-expanded='true'가 되고 다시 클릭하면 'false'가 된다", () => {
    const { container } = render(<Home />);
    const firstFaqButton = container.querySelector<HTMLButtonElement>("button[aria-controls^='faq-answer-']");
    expect(firstFaqButton).not.toBeNull();
    expect(firstFaqButton?.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(firstFaqButton!);
    expect(firstFaqButton?.getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(firstFaqButton!);
    expect(firstFaqButton?.getAttribute("aria-expanded")).toBe("false");
  });

  it("검색 입력에 'zzzzzzzz'를 입력하면 '검색 결과가 없어요.'가 보이고, '검색어 지우기' 버튼을 누르면 입력이 비고 질문 버튼이 다시 보인다", () => {
    const { container } = render(<Home />);
    const searchInput = container.querySelector<HTMLInputElement>("input[aria-label='자주 묻는 질문 검색']");
    expect(searchInput).not.toBeNull();

    fireEvent.change(searchInput!, { target: { value: "zzzzzzzz" } });

    expect(container.textContent).toContain("검색 결과가 없어요.");
    const questionsAfterSearch = container.querySelectorAll("button[aria-controls^='faq-answer-']");
    expect(questionsAfterSearch.length).toBe(0);

    const clearButton = container.querySelector<HTMLButtonElement>("button[aria-label='검색어 지우기']");
    expect(clearButton).not.toBeNull();

    fireEvent.click(clearButton!);
    expect(searchInput?.value).toBe("");

    expect(container.textContent).not.toContain("검색 결과가 없어요.");
    const questionsRestored = container.querySelectorAll("button[aria-controls^='faq-answer-']");
    expect(questionsRestored.length).toBeGreaterThan(0);
  });
});
