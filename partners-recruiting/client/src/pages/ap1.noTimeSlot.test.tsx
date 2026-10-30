// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Apply from "./Apply";

const mockSubmitMutate = vi.fn();
const mockSetLocation = vi.fn();

vi.mock("wouter", () => ({
  useLocation: () => ["", mockSetLocation],
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      submitConsultation: {
        useMutation: () => ({ mutate: mockSubmitMutate, isPending: false }),
      },
      track: { useMutation: () => ({ mutate: vi.fn() }) },
      config: { useQuery: () => ({ data: null }) },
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

describe("ap1.noTimeSlot - 세부 상담 시간대 제거 검증", () => {
  beforeEach(() => {
    mockSubmitMutate.mockClear();
    mockSetLocation.mockClear();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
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

  it("Apply 렌더 시 #apply-time-select는 있고 #apply-timeslot-select 및 '세부 상담 시간대' 텍스트는 없다", () => {
    const { container } = render(<Apply />);

    const timeSelect = container.querySelector("#apply-time-select");
    expect(timeSelect).not.toBeNull();

    const timeslotSelect = container.querySelector("#apply-timeslot-select");
    expect(timeslotSelect).toBeNull();

    expect(screen.queryByText("세부 상담 시간대")).toBeNull();
  });

  it("상담 희망 시간만 고르고 제출 시 mutation 1회 호출 및 payload에 preferredTimeSlot 키가 없다", () => {
    const { container } = render(<Apply />);

    fireEvent.change(container.querySelector("#apply-name-input")!, { target: { value: "홍길동" } });
    fireEvent.change(container.querySelector("#apply-phone-input")!, { target: { value: "010-1234-5678" } });

    const timeSelect = container.querySelector("#apply-time-select") as HTMLSelectElement;
    fireEvent.change(timeSelect, { target: { value: "오전 9시~12시" } });

    const contactRadio = container.querySelector('input[type="radio"][value="전화"]') as HTMLInputElement;
    fireEvent.click(contactRadio);

    const privacyCheckbox = container.querySelector("#consent-checkbox-privacy") as HTMLInputElement;
    fireEvent.click(privacyCheckbox);

    const submitBtn = screen.getByRole("button", { name: "상담 신청하기" });
    fireEvent.click(submitBtn);

    expect(mockSubmitMutate).toHaveBeenCalledTimes(1);
    const payload = mockSubmitMutate.mock.calls[0][0];
    expect(payload.name).toBe("홍길동");
    expect(payload.preferredTime).toBe("오전 9시~12시");
    expect("preferredTimeSlot" in payload).toBe(false);
  });
});
