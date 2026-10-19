// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useAdminDashboardRefresh } from "./adminDashboardRefresh.js";

// trpc mock
let mockLatestChangeData: { latestUpdatedAt?: string | null } | undefined = {
  latestUpdatedAt: "2026-10-20T10:00:00.000Z",
};

vi.mock("../lib/trpc.js", () => ({
  trpc: {
    leadInbox: {
      latestChange: {
        useQuery: vi.fn(() => ({
          data: mockLatestChangeData,
        })),
      },
    },
  },
}));

describe("adminDashboardRefresh — 대시보드 변경 표식 기반 재조회 훅", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockLatestChangeData = {
      latestUpdatedAt: "2026-10-20T10:00:00.000Z",
    };
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("1. 표식이 그대로 유지되면 60초가 지나도 refetch가 호출되지 않는다 (refetch 0)", () => {
    const onRefetch = vi.fn();
    renderHook(() => useAdminDashboardRefresh(onRefetch));

    // 60초 경과
    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(onRefetch).toHaveBeenCalledTimes(0);

    // 다시 60초(총 120초) 경과해도 표식 변화 없으면 0
    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(onRefetch).toHaveBeenCalledTimes(0);
  });

  it("2. 표식(latestUpdatedAt)이 바뀌면 refetch가 정확히 1회 호출된다", () => {
    const onRefetch = vi.fn();
    const { rerender } = renderHook(
      ({ latest }) =>
        useAdminDashboardRefresh(onRefetch, { latestUpdatedAt: latest }),
      {
        initialProps: { latest: "2026-10-20T10:00:00.000Z" },
      }
    );

    expect(onRefetch).toHaveBeenCalledTimes(0);

    // 표식 변경 발생
    rerender({ latest: "2026-10-20T10:01:30.000Z" });

    expect(onRefetch).toHaveBeenCalledTimes(1);

    // 같은 표식으로 다시 리렌더링 시에는 호출되지 않음
    rerender({ latest: "2026-10-20T10:01:30.000Z" });
    expect(onRefetch).toHaveBeenCalledTimes(1);
  });

  it("3. 표식이 변경되지 않더라도 10분 안전망 주기 도달 시 refetch가 1회 호출된다", () => {
    const onRefetch = vi.fn();
    renderHook(() => useAdminDashboardRefresh(onRefetch));

    expect(onRefetch).toHaveBeenCalledTimes(0);

    // 9분 59초 경과 시점: 아직 안전망 미도달
    act(() => {
      vi.advanceTimersByTime(599_000);
    });
    expect(onRefetch).toHaveBeenCalledTimes(0);

    // 10분 도달 (추가 1초 경과, 총 600,000ms)
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(onRefetch).toHaveBeenCalledTimes(1);

    // 다시 10분 경과 (총 20분) 시 2회째 호출
    act(() => {
      vi.advanceTimersByTime(600_000);
    });
    expect(onRefetch).toHaveBeenCalledTimes(2);
  });
});
