// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const { mockListRefetch, mockLatestChangeUseQuery, mockListUseQuery } = vi.hoisted(() => ({
  mockListRefetch: vi.fn(),
  mockLatestChangeUseQuery: vi.fn(),
  mockListUseQuery: vi.fn(),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      leadInbox: {
        list: { invalidate: vi.fn() },
        latestChange: { invalidate: vi.fn() },
      },
    }),
    leadInbox: {
      list: {
        useQuery: (...args: any[]) => mockListUseQuery(...args),
      },
      latestChange: {
        useQuery: (...args: any[]) => mockLatestChangeUseQuery(...args),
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
        list: { invalidate: vi.fn() },
        latestChange: { invalidate: vi.fn() },
      },
    }),
    leadInbox: {
      list: {
        useQuery: (...args: any[]) => mockListUseQuery(...args),
      },
      latestChange: {
        useQuery: (...args: any[]) => mockLatestChangeUseQuery(...args),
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

import { useLeadInbox } from "./useLeadInbox.js";

describe("useLeadInbox.refresh — 공용 인박스 훅의 표식 기반 재조회", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockListRefetch.mockClear();
    mockLatestChangeUseQuery.mockClear();
    mockListUseQuery.mockClear();

    mockListUseQuery.mockImplementation(() => ({
      data: {
        items: [{ id: "lead-1", name: "홍길동", updatedAt: "2026-10-20T10:00:00.000Z" }],
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: mockListRefetch,
    }));

    mockLatestChangeUseQuery.mockImplementation(() => ({
      data: { latestUpdatedAt: "2026-10-20T10:00:00.000Z" },
      isLoading: false,
      isError: false,
    }));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("1. isDirectScope(scope: 'my')에서도 표식이 그대로면 60초가 지나도 목록 refetch가 호출되지 않는다 (0회)", () => {
    renderHook(() => useLeadInbox({ scope: "my" }));

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(mockListRefetch).toHaveBeenCalledTimes(0);

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(mockListRefetch).toHaveBeenCalledTimes(0);
  });

  it("2. isDirectScope(scope: 'my')에서 표식이 바뀌면 목록 refetch가 1회 호출된다", () => {
    const { rerender } = renderHook(
      ({ latest }) => useLeadInbox({ scope: "my", latestUpdatedAt: latest }),
      {
        initialProps: { latest: "2026-10-20T10:00:00.000Z" },
      }
    );

    expect(mockListRefetch).toHaveBeenCalledTimes(0);

    // 표식 변경 발생
    rerender({ latest: "2026-10-20T10:01:00.000Z" });

    expect(mockListRefetch).toHaveBeenCalledTimes(1);

    // 동일 표식 재렌더링 시에는 추가 호출 없음
    rerender({ latest: "2026-10-20T10:01:00.000Z" });
    expect(mockListRefetch).toHaveBeenCalledTimes(1);
  });

  it("3. isDirectScope(scope: 'unassigned')에서도 표식이 바뀌면 목록 refetch가 1회 호출된다", () => {
    const { rerender } = renderHook(
      ({ latest }) => useLeadInbox({ scope: "unassigned", latestUpdatedAt: latest }),
      {
        initialProps: { latest: "2026-10-20T10:00:00.000Z" },
      }
    );

    expect(mockListRefetch).toHaveBeenCalledTimes(0);

    rerender({ latest: "2026-10-20T10:03:00.000Z" });

    expect(mockListRefetch).toHaveBeenCalledTimes(1);
  });

  it("4. isDirectScope(scope: 'my')에서도 10분 안전망 주기 도달 시 목록 refetch가 1회 호출된다", () => {
    renderHook(() => useLeadInbox({ scope: "my" }));

    expect(mockListRefetch).toHaveBeenCalledTimes(0);

    // 9분 59초 경과
    act(() => {
      vi.advanceTimersByTime(599_000);
    });
    expect(mockListRefetch).toHaveBeenCalledTimes(0);

    // 10분 경과 (600,000ms)
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(mockListRefetch).toHaveBeenCalledTimes(1);
  });

  it("5. isDirectScope가 아닌 경우(scope: 'branch')에도 표식 변경 시 목록 refetch가 1회 호출된다", () => {
    const { rerender } = renderHook(
      ({ latest }) => useLeadInbox({ scope: "branch", latestUpdatedAt: latest }),
      {
        initialProps: { latest: "2026-10-20T10:00:00.000Z" },
      }
    );

    expect(mockListRefetch).toHaveBeenCalledTimes(0);

    rerender({ latest: "2026-10-20T10:05:00.000Z" });

    expect(mockListRefetch).toHaveBeenCalledTimes(1);
  });

  it("6. isDirectScope(scope: 'my')일 때 표식 쿼리 범위는 포함 범위인 'all', branch일 때는 'branch'", () => {
    mockLatestChangeUseQuery.mockClear();

    renderHook(() => useLeadInbox({ scope: "my" }));

    expect(mockLatestChangeUseQuery).toHaveBeenCalled();
    const myCallInput = mockLatestChangeUseQuery.mock.calls[0]?.[0];
    expect(myCallInput?.scope).toBe("all");

    mockLatestChangeUseQuery.mockClear();

    renderHook(() => useLeadInbox({ scope: "branch" }));

    expect(mockLatestChangeUseQuery).toHaveBeenCalled();
    const branchCallInput = mockLatestChangeUseQuery.mock.calls[0]?.[0];
    expect(branchCallInput?.scope).toBe("branch");
  });
});
