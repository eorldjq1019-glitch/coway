// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { usePartnerLeadFilters } from "./usePartnerLeadFilters";

describe("usePartnerLeadFilters date default (ad1.dateDefault.test.tsx)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // 2026-11-01T12:00:00+09:00
    vi.setSystemTime(new Date("2026-11-01T12:00:00+09:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const mockLeads = [
    {
      id: "lead-oct",
      name: "10월 지원자",
      createdAt: "2026-10-31T15:00:00+09:00",
      status: "new",
    },
    {
      id: "lead-nov",
      name: "11월 지원자",
      createdAt: "2026-11-01T09:00:00+09:00",
      status: "new",
    },
  ];

  it("오늘이 11-01일 때 10-31 생성자와 11-01 생성자 둘 다 기본 목록에 보인다", () => {
    const { result } = renderHook(() => usePartnerLeadFilters(mockLeads as any));

    expect(result.current.dateRange).toEqual({
      kind: "month",
      year: 2026,
      month: "ALL",
    });
    expect(result.current.filteredLeads.map((l: any) => l.id)).toEqual(["lead-nov", "lead-oct"]);
  });

  it("초기화(resetFilters) 후에도 올해 전체로 돌아와 둘 다 보인다", () => {
    const { result } = renderHook(() => usePartnerLeadFilters(mockLeads as any));

    // 임의로 11월만 선택
    act(() => {
      result.current.setDateRange({ kind: "month", year: 2026, month: 11 });
    });
    expect(result.current.filteredLeads.map((l: any) => l.id)).toEqual(["lead-nov"]);

    // resetFilters 실행
    act(() => {
      result.current.resetFilters();
    });
    expect(result.current.dateRange).toEqual({
      kind: "month",
      year: 2026,
      month: "ALL",
    });
    expect(result.current.filteredLeads.map((l: any) => l.id)).toEqual(["lead-nov", "lead-oct"]);
  });

  it("날짜 칩으로 이번 달(11월)을 고르면 11-01 것만 보인다", () => {
    const { result } = renderHook(() => usePartnerLeadFilters(mockLeads as any));

    act(() => {
      result.current.setDateRange({ kind: "month", year: 2026, month: 11 });
    });

    expect(result.current.filteredLeads.map((l: any) => l.id)).toEqual(["lead-nov"]);
  });
});
