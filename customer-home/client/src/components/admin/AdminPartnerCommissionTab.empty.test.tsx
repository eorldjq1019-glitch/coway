/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import React from "react";
import { AdminPartnerCommissionTab } from "./AdminPartnerCommissionTab";

const mockSaveMutate = vi.fn();

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ partnerAdmin: { settings: { invalidate: vi.fn() } } }),
    partnerAdmin: {
      settings: {
        useQuery: () => ({ data: { commission: null }, isLoading: false, isError: false, refetch: vi.fn() }),
      },
      saveCommission: {
        useMutation: () => ({ mutate: mockSaveMutate, isPending: false }),
      },
    },
  },
}));

describe("AdminPartnerCommissionTab 빈칸 저장 차단", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it("기본 단가·제품군 모두 빈칸이면 저장 호출 0회", () => {
    render(<AdminPartnerCommissionTab />);
    fireEvent.click(screen.getByText("장팀장렌탈 단가 저장"));
    expect(mockSaveMutate).toHaveBeenCalledTimes(0);
  });

  it("기본 단가 180000 입력 후 저장하면 1회 호출", () => {
    render(<AdminPartnerCommissionTab />);
    fireEvent.change(screen.getByPlaceholderText("180000"), { target: { value: "180000" } });
    fireEvent.click(screen.getByText("장팀장렌탈 단가 저장"));
    expect(mockSaveMutate).toHaveBeenCalledTimes(1);
  });
});
