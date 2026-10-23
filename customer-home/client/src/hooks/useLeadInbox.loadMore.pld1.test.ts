// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const { mockFetch, mockListUseQuery } = vi.hoisted(() => ({
  mockFetch: vi.fn(),
  mockListUseQuery: vi.fn(),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      leadInbox: {
        list: {
          fetch: mockFetch,
          invalidate: vi.fn(),
        },
        latestChange: { invalidate: vi.fn() },
      },
    }),
    leadInbox: {
      list: {
        useQuery: (...args: any[]) => mockListUseQuery(...args),
      },
      latestChange: {
        useQuery: () => ({ data: null }),
      },
      claimLead: {
        useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
      },
      updateStage: {
        useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
      },
    },
  },
}));

vi.mock("../lib/trpc.js", () => ({
  trpc: {
    useUtils: () => ({
      leadInbox: {
        list: {
          fetch: mockFetch,
          invalidate: vi.fn(),
        },
        latestChange: { invalidate: vi.fn() },
      },
    }),
    leadInbox: {
      list: {
        useQuery: (...args: any[]) => mockListUseQuery(...args),
      },
      latestChange: {
        useQuery: () => ({ data: null }),
      },
      claimLead: {
        useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
      },
      updateStage: {
        useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
      },
    },
  },
}));

import { useLeadInbox } from "./useLeadInbox";

describe("useLeadInbox.loadMore.pld1 tests (101건 이후 더 보기)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. hasMore true 시 loadMore 호출로 두 페이지 합쳐서 반환 및 중복 제거", async () => {
    mockListUseQuery.mockReturnValue({
      data: {
        items: [
          { id: "lead-1", name: "홍길동" },
          { id: "lead-2", name: "김철수" },
        ],
        hasMore: true,
        nextCursor: { updatedAt: "2026-10-23T10:00:00.000Z", id: "lead-2" },
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    });

    mockFetch.mockResolvedValueOnce({
      items: [
        { id: "lead-2", name: "김철수 (중복페이지)" },
        { id: "lead-3", name: "이영희" },
      ],
      hasMore: false,
      nextCursor: undefined,
    });

    const { result } = renderHook(() => useLeadInbox({ source: "partner" }));

    expect(result.current.hasMore).toBe(true);
    expect(result.current.items).toHaveLength(2);

    await act(async () => {
      await result.current.loadMore();
    });

    // lead-2 중복 제거되어 1페이지 lead-1, lead-2 + 2페이지 lead-3 => 총 3건
    expect(result.current.items).toHaveLength(3);
    expect(result.current.items.map((i: any) => i.id)).toEqual(["lead-1", "lead-2", "lead-3"]);
    expect(result.current.hasMore).toBe(false);
  });

  it("2. hasMore=true 이면 결과 0건인 페이지도 오류 없이 처리", async () => {
    mockListUseQuery.mockReturnValue({
      data: {
        items: [{ id: "lead-1", name: "홍길동" }],
        hasMore: true,
        nextCursor: { updatedAt: "2026-10-23T10:00:00.000Z", id: "lead-1" },
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    });

    mockFetch.mockResolvedValueOnce({
      items: [],
      hasMore: false,
      nextCursor: undefined,
    });

    const { result } = renderHook(() => useLeadInbox({ source: "partner" }));

    await act(async () => {
      await result.current.loadMore();
    });

    expect(result.current.items).toHaveLength(1);
    expect(result.current.hasMore).toBe(false);
  });
});
