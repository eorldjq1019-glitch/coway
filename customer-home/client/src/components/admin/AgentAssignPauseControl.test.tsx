/** @vitest-environment jsdom */
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { AgentAssignPauseControl } from "./AgentAssignPauseControl";
import type { PublicUser } from "@/../../server/db/admin.users";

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

describe("AS1: AgentAssignPauseControl 단위 테스트", () => {
  const baseAgent: PublicUser = {
    id: "user-1",
    openId: "agent-1",
    role: "agent",
    createdAt: new Date(),
    mfaEnabled: false,
    name: "김상담",
    email: "agent@coway.test",
    assignPausedUntil: null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("1. 기본 상담원 카드에 배정 제외 컨트롤 렌더링", () => {
    render(<AgentAssignPauseControl user={baseAgent} />);
    expect(screen.getByText("배정 제외(휴가)")).toBeTruthy();
    expect(screen.getByRole("button", { name: "저장" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "해제" })).toBeNull();
  });

  it("2. 휴가 설정된 상담원은 상태(10-25까지 배정 제외) 및 해제 버튼 표시", () => {
    const pausedAgent: PublicUser = {
      ...baseAgent,
      assignPausedUntil: "2026-10-25",
    };
    render(<AgentAssignPauseControl user={pausedAgent} />);
    expect(screen.getByText("10-25까지 배정 제외")).toBeTruthy();
    expect(screen.getByRole("button", { name: "해제" })).toBeTruthy();
  });

  it("3. 날짜 입력 후 저장 버튼 클릭 시 mutate 1회 호출", () => {
    render(<AgentAssignPauseControl user={baseAgent} />);
    const dateInput = screen.getByLabelText("배정 제외 복귀일");
    fireEvent.change(dateInput, { target: { value: "2026-10-30" } });

    const saveBtn = screen.getByRole("button", { name: "저장" });
    fireEvent.click(saveBtn);

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith({
      userId: "agent-1",
      until: "2026-10-30",
    });
  });

  it("4. 해제 버튼 클릭 시 mutate 1회(until: null) 호출", () => {
    const pausedAgent: PublicUser = {
      ...baseAgent,
      assignPausedUntil: "2026-10-25",
    };
    render(<AgentAssignPauseControl user={pausedAgent} />);

    const clearBtn = screen.getByRole("button", { name: "해제" });
    fireEvent.click(clearBtn);

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith({
      userId: "agent-1",
      until: null,
    });
  });
});
