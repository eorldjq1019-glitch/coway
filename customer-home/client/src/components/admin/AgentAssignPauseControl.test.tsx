/** @vitest-environment jsdom */
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { AgentAssignPauseControl, type AgentUserItem } from "./AgentAssignPauseControl";

const mockMutate = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    admin: {
      setAssignPause: {
        useMutation: (opts?: any) => ({
          mutate: (vars: any) => {
            mockMutate(vars);
            opts?.onSuccess?.(undefined, vars);
          },
          isPending: false,
        }),
      },
    },
  },
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, opts?: any) => (typeof opts === "string" ? opts : opts?.defaultValue) || key,
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("PL-LV1-5: AgentAssignPauseControl 단위 테스트", () => {
  const fixedToday = "2026-10-23";
  const baseAgent: AgentUserItem = {
    id: "user-1",
    openId: "agent-1",
    role: "agent",
    name: "김상담",
    assignPauseFrom: null,
    assignPausedUntil: null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("1. 기본 상담원 카드에 배정 제외 컨트롤 렌더링", () => {
    render(<AgentAssignPauseControl user={baseAgent} todayKst={fixedToday} />);
    expect(screen.getByText("배정 제외(휴가)")).toBeTruthy();
    expect(screen.getByRole("button", { name: /저장/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /기간 선택/ })).toBeTruthy();
    expect(screen.getByText("없음")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "해제" })).toBeNull();
  });

  it("2. 휴가 설정된 상담원은 상태(휴가 중 / 요약) 및 해제 버튼 표시", () => {
    const pausedAgent: AgentUserItem = {
      ...baseAgent,
      assignPauseFrom: "2026-10-20",
      assignPausedUntil: "2026-10-25",
    };
    render(<AgentAssignPauseControl user={pausedAgent} todayKst={fixedToday} />);
    expect(screen.getByText("휴가 중")).toBeTruthy();
    expect(screen.getByText(/10월 25일/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "해제" })).toBeTruthy();
  });

  it("3. 날짜 입력 후 저장 버튼 클릭 시 mutate 1회 호출", () => {
    render(<AgentAssignPauseControl user={baseAgent} todayKst={fixedToday} />);
    const rangeBtn = screen.getByRole("button", { name: /기간 선택/ });
    fireEvent.click(rangeBtn);

    const startBtn = screen.getByRole("button", { name: "2026년 10월 25일" });
    const endBtn = screen.getByRole("button", { name: "2026년 10월 30일" });
    fireEvent.click(startBtn);
    fireEvent.click(endBtn);

    const saveBtn = screen.getByRole("button", { name: /저장/ });
    fireEvent.click(saveBtn);

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith({
      userId: "agent-1",
      from: "2026-10-25",
      until: "2026-10-30",
    });
  });

  it("4. 해제 버튼 클릭 시 mutate 1회(until: null) 호출", () => {
    const pausedAgent: AgentUserItem = {
      ...baseAgent,
      assignPausedUntil: "2026-10-25",
    };
    render(<AgentAssignPauseControl user={pausedAgent} todayKst={fixedToday} />);

    const clearBtn = screen.getByRole("button", { name: "해제" });
    fireEvent.click(clearBtn);

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith({
      userId: "agent-1",
      until: null,
    });
  });
});
