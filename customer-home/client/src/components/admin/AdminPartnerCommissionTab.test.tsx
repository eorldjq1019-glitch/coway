/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import React from "react";
import { AdminPartnerCommissionTab } from "./AdminPartnerCommissionTab";

const mockSaveMutate = vi.fn();
const mockUpdateSettingsMutate = vi.fn();
const mockInvalidate = vi.fn();

const { mockSettingsData } = vi.hoisted(() => ({
  mockSettingsData: {
    kakaoChannelUrl: "https://pf.kakao.com/_test",
    commission: {
      perUnitKrw: 180000,
      asOf: "2026-09",
      byCategory: { 정수기: 200000 },
      withholdingRate: 0.033,
    },
  },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      partnerAdmin: { settings: { invalidate: mockInvalidate } },
    }),
    partnerAdmin: {
      settings: {
        useQuery: () => ({
          data: mockSettingsData,
          isLoading: false,
          isError: false,
          refetch: vi.fn(),
        }),
      },
      saveCommission: {
        useMutation: () => ({
          mutate: mockSaveMutate,
          isPending: false,
        }),
      },
      updateSettings: {
        useMutation: () => ({
          mutate: mockUpdateSettingsMutate,
          isPending: false,
        }),
      },
    },
  },
}));

describe("AdminPartnerCommissionTab Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("초기 렌더 시 commission 정보와 15종 카테고리 입력창이 정상 렌더된다", () => {
    render(<AdminPartnerCommissionTab />);

    expect(screen.getByText(/장팀장렌탈 제품군별 수수료 단가 및 정책/)).toBeDefined();
    expect(screen.getByDisplayValue("180000")).toBeDefined();
    expect(screen.getByDisplayValue("2026-09")).toBeDefined();
    expect(screen.getByDisplayValue("200000")).toBeDefined();
    expect(screen.getByText(/원천징수율:/)).toBeDefined();
  });

  it("단가 저장 클릭 시 saveCommission 뮤테이션이 호출되고 updateSettings는 호출되지 않는다", () => {
    render(<AdminPartnerCommissionTab />);

    const saveButton = screen.getByRole("button", { name: /장팀장렌탈 단가 저장/ });
    fireEvent.click(saveButton);

    expect(mockSaveMutate).toHaveBeenCalledTimes(1);
    expect(mockSaveMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        perUnitKrw: 180000,
        asOf: "2026-09",
        withholdingRate: 0.033,
        byCategory: expect.objectContaining({ 정수기: 200000 }),
      }),
    );
    expect(mockUpdateSettingsMutate).not.toHaveBeenCalled();
  });
});
