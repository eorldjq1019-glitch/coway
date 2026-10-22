/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import React from "react";
import { AdminPartnerSiteSettingsContent } from "@/pages/AdminPartnerSiteSettings";

const mockUpdateSettingsMutate = vi.fn();
const mockInvalidate = vi.fn();

const { mockSettingsData } = vi.hoisted(() => ({
  mockSettingsData: {
    kakaoChannelUrl: "https://pf.kakao.com/_test",
    messagingProvider: "unconfigured",
    heroTopEarning: "500",
    heroAvgEarning: "200",
    heroOfficeWorkerAvg: "150",
    selfRentalAllowed: true,
    heroEyebrow: "기존 윗줄",
    heroHeadline: "기존 제목",
    heroStatLine: "기존 아랫줄",
    applyLockedWeekdays: [1],
    recruitingClaims: {
      supportMaxAmount: 300000,
      supportCondition: "3건",
      asOf: "2026-09",
      evidenceNote: "메모",
      selfRentalAllowed: true,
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
      updateSettings: {
        useMutation: () => ({
          mutate: mockUpdateSettingsMutate,
          isPending: false,
        }),
      },
    },
  },
}));

describe("AdminPartnerOw1 — 첫 화면 문구 & 신청 잠금 요일", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    cleanup();
  });

  it("두 카드 렌더·체크 토글 후 저장 시 mutation 인자에 applyLockedWeekdays:[0,6] 및 문구 3키 포함", async () => {
    render(<AdminPartnerSiteSettingsContent />);

    // 1. 첫 화면 문구 카드 렌더 확인 및 수정
    const eyebrowInput = screen.getByDisplayValue("기존 윗줄");
    fireEvent.change(eyebrowInput, { target: { value: "새 윗줄" } });

    const headlineInput = screen.getByDisplayValue("기존 제목");
    fireEvent.change(headlineInput, { target: { value: "새로운\n큰 제목" } });

    const statLineInput = screen.getByDisplayValue("기존 아랫줄");
    fireEvent.change(statLineInput, { target: { value: "새 아랫줄 설명" } });

    // 2. 신청 잠금 요일 카드 렌더 확인 및 토글
    // 초기 [1](월요일)이 선택되어 있음 -> 월요일 해제, 일요일(0)과 토요일(6) 체크
    const mondayCheckbox = screen.getByLabelText("월요일");
    expect((mondayCheckbox as HTMLInputElement).checked).toBe(true);
    fireEvent.click(mondayCheckbox); // 토글 해제

    const sundayCheckbox = screen.getByLabelText("일요일");
    expect((sundayCheckbox as HTMLInputElement).checked).toBe(false);
    fireEvent.click(sundayCheckbox); // 0 추가

    const saturdayCheckbox = screen.getByLabelText("토요일");
    expect((saturdayCheckbox as HTMLInputElement).checked).toBe(false);
    fireEvent.click(saturdayCheckbox); // 6 추가

    // 3. 전체 설정 저장 버튼 클릭
    const saveButton = screen.getByRole("button", { name: /전체 설정 저장/ });
    fireEvent.click(saveButton);

    expect(mockUpdateSettingsMutate).toHaveBeenCalledTimes(1);
    const calledArg = mockUpdateSettingsMutate.mock.calls[0][0];

    expect(calledArg.heroEyebrow).toBe("새 윗줄");
    expect(calledArg.heroHeadline).toBe("새로운\n큰 제목");
    expect(calledArg.heroStatLine).toBe("새 아랫줄 설명");
    expect(calledArg.applyLockedWeekdays).toEqual([0, 6]);
  });
});
