/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import React from "react";
import { CapacityPanel } from "./CapacityPanel";

const mockToast = {
  success: vi.fn(),
  error: vi.fn(),
};

vi.mock("sonner", () => ({
  toast: {
    success: (...args: any[]) => mockToast.success(...args),
    error: (...args: any[]) => mockToast.error(...args),
  },
}));

let mockStatusData: any = null;
let statusQueryFn = vi.fn();
let mockSaveLimitsMutateAsync = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    capacity: {
      status: {
        useQuery: (input: any, opts: any) => {
          statusQueryFn(input, opts);
          if (opts?.refetchInterval && typeof opts.refetchInterval === "number") {
            React.useEffect(() => {
              const id = setInterval(() => {
                statusQueryFn(input, opts);
              }, opts.refetchInterval);
              return () => clearInterval(id);
            }, []);
          }
          return {
            data: mockStatusData,
            isLoading: false,
            isFetching: false,
            refetch: vi.fn(),
          };
        },
      },
      saveLimits: {
        useMutation: () => ({
          mutateAsync: mockSaveLimitsMutateAsync,
          isPending: false,
        }),
      },
    },
  },
}));

describe("CapacityPanel Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStatusData = {
      measuredAt: "2026-10-19T01:30:00.000Z",
      limits: {
        warnPercent: 75,
        criticalPercent: 90,
        supabaseDbSizeBytes: 8 * 1024 * 1024 * 1024,
        monthlyVisitorsLimit: 300000,
        capacityAlertPhone: "01012345678",
      },
      metrics: [
        {
          key: "vercel_spend",
          used: 12.34,
          limit: 50.00,
          percent: 25,
          unit: "USD",
          source: "vercel_webhook",
          measuredAt: "2026-10-19T01:30:00.000Z",
          status: "ok",
        },
        {
          key: "supabase_db_size",
          used: 1.2 * 1024 * 1024 * 1024,
          limit: 8 * 1024 * 1024 * 1024,
          percent: 15,
          unit: "bytes",
          source: "supabase",
          measuredAt: "2026-10-19T01:30:00.000Z",
          status: "ok",
        },
        {
          key: "supabase_connections",
          used: 15,
          limit: 100,
          percent: 15,
          unit: "count",
          source: "supabase",
          measuredAt: "2026-10-19T01:30:00.000Z",
          status: "ok",
        },
        {
          key: "monthly_visitors",
          used: 12345,
          limit: 300000,
          percent: 4,
          unit: "visitors",
          source: "dailyStats",
          measuredAt: "2026-10-19T01:30:00.000Z",
          status: "ok",
        },
      ],
    };
  });

  afterEach(() => {
    cleanup();
  });

  it("1. 4지표 렌더·단위 표기(USD/GB/쉼표)", () => {
    render(<CapacityPanel />);

    expect(screen.getByText("사용량 현황")).toBeDefined();
    expect(screen.getByText("(2026.10.19 10:30)")).toBeDefined();

    expect(screen.getByText("Vercel 이번 달 지출")).toBeDefined();
    expect(screen.getByText("$12.34 / $50.00 (25%)")).toBeDefined();

    expect(screen.getByText("DB 용량")).toBeDefined();
    expect(screen.getByText("1.2 GB / 8.0 GB (15%)")).toBeDefined();

    expect(screen.getByText("DB 동시 접속")).toBeDefined();
    expect(screen.getByText("15 / 100 (15%)")).toBeDefined();

    expect(screen.getByText("이번 달 방문자")).toBeDefined();
    expect(screen.getByText("12,345 / 300,000 (4%)")).toBeDefined();

    const okBadges = screen.getAllByText("정상");
    expect(okBadges.length).toBe(4);
  });

  it("2. warn 1개면 경고 띠 렌더링", () => {
    mockStatusData.metrics[1] = {
      ...mockStatusData.metrics[1],
      percent: 80,
      status: "warn",
    };

    render(<CapacityPanel />);

    expect(
      screen.getByText("용량 1개 항목이 75% 를 넘었습니다 — 요금제·한도를 확인하세요")
    ).toBeDefined();
    expect(screen.getByText("주의 75%↑")).toBeDefined();
  });

  it("3. unknown 사유 문구(웹훅·빠진 날)", () => {
    mockStatusData.metrics[0] = {
      ...mockStatusData.metrics[0],
      status: "unknown",
    };
    mockStatusData.metrics[3] = {
      ...mockStatusData.metrics[3],
      status: "unknown",
      metadata: { missingOrCappedDates: ["2026-10-01", "2026-10-02"] },
    };

    render(<CapacityPanel />);

    expect(
      screen.getByText(
        "Vercel 지출 웹훅이 아직 들어오지 않았습니다(Vercel 대시보드 Spend Management 에서 웹훅 연결 필요)"
      )
    ).toBeDefined();
    expect(
      screen.getByText("집계가 빠진 날이 있습니다: 2026-10-01, 2026-10-02")
    ).toBeDefined();
  });

  it("4. 주의 ≥ 위험이면 저장 막힘", async () => {
    render(<CapacityPanel />);

    fireEvent.click(screen.getByText("한도 설정"));

    const inputs = screen.getAllByRole("spinbutton");
    const warnInput = inputs[0];
    const critInput = inputs[1];

    fireEvent.change(warnInput, { target: { value: "90" } });
    fireEvent.change(critInput, { target: { value: "90" } });

    const submitBtn = screen.getByRole("button", { name: "저장" });
    expect(submitBtn.hasAttribute("disabled")).toBe(true);

    const form = submitBtn.closest("form");
    if (form) fireEvent.submit(form);

    expect(mockSaveLimitsMutateAsync).not.toHaveBeenCalled();
    expect(screen.getByText("주의 기준은 위험 기준보다 작아야 합니다.")).toBeDefined();
  });

  it("5. 저장 성공 시 saveLimits 호출 인자(GB→bytes 변환)", async () => {
    mockSaveLimitsMutateAsync.mockResolvedValueOnce({ success: true });

    render(<CapacityPanel />);

    fireEvent.click(screen.getByText("한도 설정"));

    const numInputs = screen.getAllByRole("spinbutton");
    fireEvent.change(numInputs[0], { target: { value: "70" } }); // warn
    fireEvent.change(numInputs[1], { target: { value: "85" } }); // crit
    fireEvent.change(numInputs[2], { target: { value: "16" } }); // db Gb
    fireEvent.change(numInputs[3], { target: { value: "500000" } }); // visitors

    const phoneInput = screen.getByPlaceholderText("비어 있어도 됨");
    fireEvent.change(phoneInput, { target: { value: "010-9876-5432" } });

    const submitBtn = screen.getByRole("button", { name: "저장" });
    await act(async () => {
      fireEvent.click(submitBtn);
    });

    expect(mockSaveLimitsMutateAsync).toHaveBeenCalledWith({
      warnPercent: 70,
      criticalPercent: 85,
      supabaseDbSizeBytes: 16 * 1024 * 1024 * 1024,
      monthlyVisitorsLimit: 500000,
      capacityAlertPhone: "01098765432",
      firestoreDailyReadsLimit: 300000,
    });
    expect(mockToast.success).toHaveBeenCalledWith("한도 설정이 저장되었습니다.");
  });

  it("6. 자동 새로고침 없음(refetchInterval 미설정 — 가짜 타이머 5분 진행 후 status 호출 1회)", () => {
    vi.useFakeTimers();

    render(<CapacityPanel />);

    expect(statusQueryFn).toHaveBeenCalledTimes(1);
    expect(statusQueryFn.mock.calls[0]?.[1]?.refetchInterval).toBeUndefined();

    act(() => {
      vi.advanceTimersByTime(5 * 60 * 1000);
    });

    expect(statusQueryFn).toHaveBeenCalledTimes(1);

    vi.useRealTimers();
  });
});
