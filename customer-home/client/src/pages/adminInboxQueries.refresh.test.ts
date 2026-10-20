// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const { mockLeadsRefetch, mockUnassignedRefetch, mockLatestChangeUseQuery, mockListUseQuery } =
  vi.hoisted(() => ({
    mockLeadsRefetch: vi.fn(),
    mockUnassignedRefetch: vi.fn(),
    mockLatestChangeUseQuery: vi.fn(),
    mockListUseQuery: vi.fn(),
  }));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    leadInbox: {
      list: {
        useQuery: (...args: any[]) => mockListUseQuery(...args),
      },
      latestChange: {
        useQuery: (...args: any[]) => mockLatestChangeUseQuery(...args),
      },
    },
  },
}));

vi.mock("../lib/trpc.js", () => ({
  trpc: {
    leadInbox: {
      list: {
        useQuery: (...args: any[]) => mockListUseQuery(...args),
      },
      latestChange: {
        useQuery: (...args: any[]) => mockLatestChangeUseQuery(...args),
      },
    },
  },
}));

import { useAdminInboxQueries } from "./adminInboxQueries.js";

describe("adminInboxQueries.refresh — 인박스 변경 표식 기반 재조회", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockLeadsRefetch.mockClear();
    mockUnassignedRefetch.mockClear();
    mockLatestChangeUseQuery.mockClear();
    mockListUseQuery.mockClear();

    mockListUseQuery.mockImplementation((input: any) => {
      if (input?.scope === "unassigned") {
        return {
          data: { items: [{ id: "unassigned-1", updatedAt: "2026-10-20T10:00:00.000Z" }] },
          isLoading: false,
          isError: false,
          refetch: mockUnassignedRefetch,
        };
      }
      return {
        data: {
          items: [{ id: "lead-1", updatedAt: "2026-10-20T10:00:00.000Z" }],
          agentPendingCount: 1,
        },
        isLoading: false,
        isError: false,
        refetch: mockLeadsRefetch,
      };
    });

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

  it("1. 표식이 그대로 유지되면 60초가 지나도 목록 refetch 0회", () => {
    renderHook(() =>
      useAdminInboxQueries({
        scope: "branch",
        statusTab: "all",
        marketingOnly: false,
        realtimeMode: false,
      })
    );

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(mockLeadsRefetch).toHaveBeenCalledTimes(0);

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(mockLeadsRefetch).toHaveBeenCalledTimes(0);
  });

  it("2. 실시간 모드에서도 표식이 그대로면 15초가 지나도 목록 refetch 0회", () => {
    renderHook(() =>
      useAdminInboxQueries({
        scope: "branch",
        statusTab: "all",
        marketingOnly: false,
        realtimeMode: true,
      })
    );

    act(() => {
      vi.advanceTimersByTime(15_000);
    });

    expect(mockLeadsRefetch).toHaveBeenCalledTimes(0);

    act(() => {
      vi.advanceTimersByTime(30_000);
    });

    expect(mockLeadsRefetch).toHaveBeenCalledTimes(0);
  });

  it("3. 표식이 바뀌면 두 목록(leadsQuery, unassignedScopeQuery) 각 1회 refetch", () => {
    const { rerender } = renderHook(
      ({ latest }) =>
        useAdminInboxQueries({
          scope: "branch",
          statusTab: "unassigned",
          marketingOnly: false,
          realtimeMode: false,
          canViewUnassignedScope: true,
          latestUpdatedAt: latest,
        }),
      {
        initialProps: { latest: "2026-10-20T10:00:00.000Z" },
      }
    );

    expect(mockLeadsRefetch).toHaveBeenCalledTimes(0);
    expect(mockUnassignedRefetch).toHaveBeenCalledTimes(0);

    // 표식 변경 발생
    rerender({ latest: "2026-10-20T10:02:00.000Z" });

    expect(mockLeadsRefetch).toHaveBeenCalledTimes(1);
    expect(mockUnassignedRefetch).toHaveBeenCalledTimes(1);
  });

  it("4. 표식이 변경되지 않더라도 10분 안전망 주기 도달 시 refetch 1회 호출", () => {
    renderHook(() =>
      useAdminInboxQueries({
        scope: "branch",
        statusTab: "all",
        marketingOnly: false,
        realtimeMode: false,
      })
    );

    expect(mockLeadsRefetch).toHaveBeenCalledTimes(0);

    // 9분 59초 경과
    act(() => {
      vi.advanceTimersByTime(599_000);
    });
    expect(mockLeadsRefetch).toHaveBeenCalledTimes(0);

    // 10분 경과 (600,000ms)
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(mockLeadsRefetch).toHaveBeenCalledTimes(1);
  });

  it("5. 실시간 모드일 때 표식 확인 주기는 15초(LEAD_INBOX_LIVE), 기본 모드일 때는 60초(LEAD_INBOX_LIST)", () => {
    mockLatestChangeUseQuery.mockClear();

    renderHook(() =>
      useAdminInboxQueries({
        scope: "branch",
        statusTab: "all",
        marketingOnly: false,
        realtimeMode: true,
      })
    );

    expect(mockLatestChangeUseQuery).toHaveBeenCalled();
    const liveCallOpts = mockLatestChangeUseQuery.mock.calls[0]?.[1];
    expect(liveCallOpts?.refetchInterval).toBe(15_000);

    mockLatestChangeUseQuery.mockClear();

    renderHook(() =>
      useAdminInboxQueries({
        scope: "branch",
        statusTab: "all",
        marketingOnly: false,
        realtimeMode: false,
      })
    );

    expect(mockLatestChangeUseQuery).toHaveBeenCalled();
    const standardCallOpts = mockLatestChangeUseQuery.mock.calls[0]?.[1];
    expect(standardCallOpts?.refetchInterval).toBe(60_000);
  });

  it("6. 화면 범위에 따른 표식 쿼리 scope 전달 (지점 범위면 branch, 미배정 전체 조회가 포함되면 all)", () => {
    mockLatestChangeUseQuery.mockClear();

    renderHook(() =>
      useAdminInboxQueries({
        scope: "branch",
        statusTab: "all",
        marketingOnly: false,
        realtimeMode: false,
      })
    );

    const call1Input = mockLatestChangeUseQuery.mock.calls[0]?.[0];
    expect(call1Input?.scope).toBe("branch");

    mockLatestChangeUseQuery.mockClear();

    renderHook(() =>
      useAdminInboxQueries({
        scope: "branch",
        statusTab: "unassigned",
        canViewUnassignedScope: true,
        marketingOnly: false,
        realtimeMode: false,
      })
    );

    const call2Input = mockLatestChangeUseQuery.mock.calls[0]?.[0];
    expect(call2Input?.scope).toBe("all");
  });
});
