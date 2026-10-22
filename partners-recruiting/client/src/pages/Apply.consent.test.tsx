// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Apply from "./Apply";
import { PRIVACY_CONSENT_VERSION } from "../../../shared/privacyConsent";

const mockSubmitMutate = vi.fn();
const mockSetLocation = vi.fn();

vi.mock("wouter", () => ({
  useLocation: () => ["", mockSetLocation],
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      submitConsultation: {
        useMutation: () => ({
          mutate: mockSubmitMutate,
          isPending: false,
        }),
      },
      track: {
        useMutation: () => ({
          mutate: vi.fn(),
        }),
      },
    },
  },
}));

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({ referralCode: "REF123" }),
  getVisitorId: () => "test-visitor-id",
  isReferralVerified: () => true,
}));

vi.mock("@/components/TextSizeControl", () => ({
  TextSizeControl: () => <div data-testid="text-size-control" />,
}));

vi.mock("@/components/SiteFooter", () => ({
  SiteFooter: () => <div data-testid="site-footer" />,
}));

describe("Apply Consent Version", () => {
  beforeEach(() => {
    mockSubmitMutate.mockClear();
    mockSetLocation.mockClear();
    window.matchMedia = window.matchMedia || vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  afterEach(() => {
    cleanup();
  });

  it("제출 시 mutate 인자의 consentVersion === PRIVACY_CONSENT_VERSION", () => {
    render(<Apply />);
    const nameInput = screen.getByPlaceholderText("이름을 입력해 주세요");
    const phoneInput = screen.getByPlaceholderText("010-0000-0000");

    fireEvent.change(nameInput, { target: { value: "홍길동" } });
    fireEvent.change(phoneInput, { target: { value: "010-1234-5678" } });

    const selects = screen.getAllByRole("combobox");
    fireEvent.change(selects[0], { target: { value: "오전 9시~12시" } });
    fireEvent.change(selects[1], { target: { value: "오전 9시~10시" } });

    const phoneRadio = screen.getByDisplayValue("전화");
    fireEvent.click(phoneRadio);

    const masterCheckbox = screen.getByLabelText("약관 전체 동의");
    fireEvent.click(masterCheckbox);

    const submitBtn = screen.getByRole("button", { name: "상담 신청하기" });
    fireEvent.click(submitBtn);

    expect(mockSubmitMutate).toHaveBeenCalledTimes(1);
    const submittedPayload = mockSubmitMutate.mock.calls[0][0];
    expect(submittedPayload.consentVersion).toBe(PRIVACY_CONSENT_VERSION);
  });
});
