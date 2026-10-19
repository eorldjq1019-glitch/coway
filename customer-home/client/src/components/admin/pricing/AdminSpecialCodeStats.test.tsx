/** @vitest-environment jsdom */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import React from "react";
(globalThis as any).React = React;

const queryCalls: any[] = [];
const mockUseQuery = vi.fn((input: any) => {
  queryCalls.push(input);
  return {
    data: [],
    isLoading: false,
    refetch: vi.fn(),
  };
});

vi.mock("@/lib/trpc", () => ({
  trpc: {
    pricingRules: {
      specialCodeStats: {
        useQuery: (input: any) => mockUseQuery(input),
      },
    },
  },
}));

import { AdminSpecialCodeStats } from "./AdminSpecialCodeStats";

describe("AdminSpecialCodeStats query key stability", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    queryCalls.length = 0;
  });

  it("리렌더 5번에 쿼리 입력 객체가 같은 값(키 안정)", () => {
    const { rerender } = render(<AdminSpecialCodeStats />);

    for (let i = 0; i < 4; i++) {
      rerender(<AdminSpecialCodeStats />);
    }

    expect(mockUseQuery).toHaveBeenCalledTimes(5);
    const firstCall = queryCalls[0];
    expect(firstCall).toBeDefined();
    expect(firstCall.from).toBeDefined();
    expect(firstCall.to).toBeDefined();

    for (let i = 1; i < 5; i++) {
      expect(queryCalls[i]).toBe(firstCall);
      expect(queryCalls[i]).toEqual(firstCall);
    }
  });
});
