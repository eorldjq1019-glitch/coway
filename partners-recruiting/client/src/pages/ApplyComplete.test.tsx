// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ApplyComplete from "./ApplyComplete";

const mockCompletionQuery = vi.fn();
const mockSetLocation = vi.fn();

vi.mock("wouter", () => ({
  useLocation: () => ["", mockSetLocation],
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      config: {
        useQuery: () => ({ data: { kakaoChannelUrl: "https://kakao.test" } }),
      },
      completion: {
        useQuery: (input: any, options: any) => {
          mockCompletionQuery(input, options);
          return {
            data: null,
            isLoading: false,
            isError: false,
          };
        },
      },
    },
  },
}));

describe("ApplyComplete Page (PL-W1A-2)", () => {
  beforeEach(() => {
    mockCompletionQuery.mockClear();
    mockSetLocation.mockClear();
    delete (window as any).location;
    (window as any).location = new URL("http://localhost/apply/complete");
  });

  afterEach(() => {
    cleanup();
  });

  it("state=existing: 담당자 확인 안내 문구 표시, completion 조회 안 함, 새 상담 신청하기 버튼 없음", () => {
    (window as any).location = new URL("http://localhost/apply/complete?state=existing");
    render(<ApplyComplete />);

    expect(screen.getByText(/이미 접수된 신청입니다/)).toBeDefined();
    expect(screen.getByText(/담당자가 확인 후 연락드립니다/)).toBeDefined();
    expect(screen.queryByRole("button", { name: "새 상담 신청하기" })).toBeNull();

    // completion 쿼리가 실행되지 않아야 함 (enabled: false)
    expect(mockCompletionQuery).toHaveBeenCalled();
    const lastCall = mockCompletionQuery.mock.calls[0];
    expect(lastCall[1]?.enabled).toBe(false);
  });

  it("파라미터 없음: 기존 '확인할 수 없어요' 문구와 '새 상담 신청하기' 버튼 표시", () => {
    (window as any).location = new URL("http://localhost/apply/complete");
    render(<ApplyComplete />);

    expect(screen.getByText(/확인할 수 없어요/)).toBeDefined();
    expect(screen.getByRole("button", { name: "새 상담 신청하기" })).toBeDefined();
  });
});
