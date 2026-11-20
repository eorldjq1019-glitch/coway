// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AuthLocksPanel } from "./AuthLocksPanel";
import { trpc } from "@/lib/trpc";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: vi.fn(() => ({ authLocks: { list: { invalidate: vi.fn() } } })),
    authLocks: {
      list: { useQuery: vi.fn() },
      unlock: { useMutation: vi.fn(() => ({ mutate: vi.fn(), isPending: false })) },
    },
  },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("AuthLocksPanel", () => {
  it("AUTHLOCKUI1: 지금 잠김은 풀리는 시각, 4단계는 관리자 해제 필요, 이미 풀린 기록은 풀림 안내", () => {
    const base = { name: null, email: null, updatedAt: 0 };
    (trpc.authLocks.list.useQuery as any).mockReturnValue({
      isLoading: false,
      isFetching: false,
      refetch: vi.fn(),
      data: [
        { ...base, id: "pw_a", kind: "pw", stage: 2, lockedUntil: Date.now() - 60_000, active: false, emailMasked: "l***@example.invalid" },
        { ...base, id: "pw_b", kind: "pw", stage: 1, lockedUntil: Date.now() + 5 * 60_000, active: true, emailMasked: "a***@coway.test" },
        { ...base, id: "otp_c", kind: "otp", stage: 4, lockedUntil: null, active: true, emailMasked: "b***@coway.test" },
      ],
    });
    render(<AuthLocksPanel />);
    expect(screen.getByText("이미 풀림 · 24시간 안에 다시 5번 틀리면 다음 단계로 잠김")).toBeDefined();
    expect(screen.getByText("풀리는 시각: 관리자 해제 필요")).toBeDefined();
    expect(screen.getAllByText(/^풀리는 시각:/)).toHaveLength(2);
  });
});
