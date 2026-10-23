// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HomeReviewSection } from "./HomeReviewSection";
import { STORE_TEXT } from "../storeTexts";

let mockQuery = {
  data: { items: [] as any[] } as any,
  isLoading: false,
  isError: false,
  refetch: vi.fn(),
};

vi.mock("@/lib/trpc", () => ({
  trpc: {
    store: {
      reviews: {
        useQuery: () => mockQuery,
      },
    },
  },
}));

vi.mock("wouter", () => ({
  Link: ({ children, ...props }: any) => <a {...props}>{children}</a>,
}));

afterEach(() => {
  cleanup();
  mockQuery = {
    data: { items: [] },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  };
});

describe("PL-C8b: HomeReviewSection 복원 기능 검증", () => {
  it("조회 실패 시 다시 시도 버튼이 렌더링되고 클릭 시 refetch 1회 호출", () => {
    const refetchFn = vi.fn();
    mockQuery = {
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: refetchFn,
    };

    const { container } = render(<HomeReviewSection />);
    const retryBtn = screen.getByRole("button", { name: STORE_TEXT.retry });
    expect(retryBtn).toBeDefined();
    expect(container.querySelector(".border.border-border.rounded-lg")).not.toBeNull();

    fireEvent.click(retryBtn);
    expect(refetchFn).toHaveBeenCalledTimes(1);
  });

  it("로딩 중일 때 렌더링되지 않음", () => {
    mockQuery = {
      data: undefined,
      isLoading: true,
      isError: false,
      refetch: vi.fn(),
    };

    const { container } = render(<HomeReviewSection />);
    expect(container.firstChild).toBeNull();
  });

  it("후기가 0건일 때 렌더링되지 않음", () => {
    mockQuery = {
      data: { items: [] },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };

    const { container } = render(<HomeReviewSection />);
    expect(container.firstChild).toBeNull();
  });

  it("후기가 있을 때 작성 시기(YYYY.MM) 표시", () => {
    mockQuery = {
      data: {
        items: [
          {
            id: "r1",
            authorMasked: "테*트",
            rating: 5,
            body: "후기 본문입니다.",
            source: "own",
            createdAt: "2026-03-15T00:00:00.000Z",
          },
        ],
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };

    const { container } = render(<HomeReviewSection />);
    expect(container.textContent).toContain("2026.03");
  });
});
