/** @vitest-environment jsdom */
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { LeaveRangeCalendar } from "./LeaveRangeCalendar";

describe("PL-LV1-4: LeaveRangeCalendar 컴포넌트 단위 테스트", () => {
  const fixedToday = "2026-10-23";

  afterEach(() => {
    cleanup();
  });

  it("1. 과거 날짜는 disabled 처리된다", () => {
    render(<LeaveRangeCalendar todayKst={fixedToday} />);
    const pastBtn = screen.getByRole("button", { name: "2026년 10월 22일" });
    const todayBtn = screen.getByRole("button", { name: "2026년 10월 23일" });
    expect((pastBtn as HTMLButtonElement).disabled).toBe(true);
    expect((todayBtn as HTMLButtonElement).disabled).toBe(false);
  });

  it("2. 두 번 클릭 시 onChange(from, until) 호출", () => {
    const handleChange = vi.fn();
    render(<LeaveRangeCalendar todayKst={fixedToday} onChange={handleChange} />);

    const startBtn = screen.getByRole("button", { name: "2026년 10월 25일" });
    const endBtn = screen.getByRole("button", { name: "2026년 10월 28일" });

    fireEvent.click(startBtn);
    expect(handleChange).not.toHaveBeenCalled();

    fireEvent.click(endBtn);
    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenCalledWith({
      from: "2026-10-25",
      until: "2026-10-28",
    });
  });

  it("3. 역순 클릭 시 앞선 날짜가 새 시작일이 된다", () => {
    const handleChange = vi.fn();
    render(<LeaveRangeCalendar todayKst={fixedToday} onChange={handleChange} />);

    const firstBtn = screen.getByRole("button", { name: "2026년 10월 27일" });
    const earlierBtn = screen.getByRole("button", { name: "2026년 10월 24일" });
    const finalEndBtn = screen.getByRole("button", { name: "2026년 10월 29일" });

    // 27일 클릭 후 24일(앞선 날짜) 클릭 -> 24일이 새 시작일
    fireEvent.click(firstBtn);
    fireEvent.click(earlierBtn);
    expect(handleChange).not.toHaveBeenCalled();

    // 29일 클릭 -> from: 24, until: 29로 onChange 호출
    fireEvent.click(finalEndBtn);
    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenCalledWith({
      from: "2026-10-24",
      until: "2026-10-29",
    });
  });

  it("4. 다음 달 및 이전 달 이동 버튼 동작", () => {
    render(<LeaveRangeCalendar todayKst={fixedToday} />);
    expect(screen.getByText("2026년 10월")).toBeTruthy();

    const nextBtn = screen.getByRole("button", { name: "다음 달" });
    fireEvent.click(nextBtn);
    expect(screen.getByText("2026년 11월")).toBeTruthy();
    expect(screen.getByRole("button", { name: "2026년 11월 15일" })).toBeTruthy();

    const prevBtn = screen.getByRole("button", { name: "이전 달" });
    fireEvent.click(prevBtn);
    expect(screen.getByText("2026년 10월")).toBeTruthy();
  });
});
