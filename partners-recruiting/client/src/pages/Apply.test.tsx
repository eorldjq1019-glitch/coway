// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Apply from "./Apply";

const mockSubmitMutate = vi.fn();
const mockSetLocation = vi.fn();
let lastMutationOptions: any = null;

vi.mock("wouter", () => ({
  useLocation: () => ["", mockSetLocation],
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      submitConsultation: {
        useMutation: (opts?: any) => {
          lastMutationOptions = opts;
          return {
            mutate: mockSubmitMutate,
            isPending: false,
          };
        },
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

describe("Apply Page (HOTFIX19-B & 18-B-1 & PL-W1A-2)", () => {
  beforeEach(() => {
    mockSubmitMutate.mockClear();
    mockSetLocation.mockClear();
    lastMutationOptions = null;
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

  it("허니팟 website 필드가 숨겨진 상태로 렌더링된다", () => {
    const { container } = render(<Apply />);
    const honeypot = container.querySelector('input[name="website"]') as HTMLInputElement;
    expect(honeypot).toBeDefined();
    expect(honeypot.getAttribute("aria-hidden")).toBe("true");
    expect(honeypot.style.display).toBe("none");
  });

  it("ConsentAccordion이 렌더링되고 필수 동의 없이는 제출 버튼이 비활성화된다", () => {
    const { container } = render(<Apply />);
    const submitBtn = screen.getByRole("button", { name: "상담 신청하기" }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    const privacyCheckbox = container.querySelector('#consent-checkbox-privacy') as HTMLInputElement;
    expect(privacyCheckbox).toBeDefined();
    fireEvent.click(privacyCheckbox);
    expect(submitBtn.disabled).toBe(false);
  });

  it("필수 및 선택 동의 체크 후 폼 제출 시 marketingConsent와 idempotencyKey가 전달되고 nightConsent는 없다", () => {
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
    expect((submitBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(submitBtn);

    expect(mockSubmitMutate).toHaveBeenCalledTimes(1);
    const submittedPayload = mockSubmitMutate.mock.calls[0][0];
    expect(submittedPayload.name).toBe("홍길동");
    expect(submittedPayload.phone).toBe("010-1234-5678");
    expect(submittedPayload.consent).toBe(true);
    expect(submittedPayload.marketingConsent).toBe(true);
    // 야간 수신 동의는 제거했다(사장님 결정 2026-09-08). 더 이상 전송하지 않는다.
    expect(submittedPayload.nightConsent).toBeUndefined();
    expect(submittedPayload.idempotencyKey).toBeDefined();
  });

  it("오해를 부르는 임시저장 안내 문구(apply-draft-note)가 렌더링되지 않는다", () => {
    const { container } = render(<Apply />);
    expect(container.querySelector(".apply-draft-note")).toBeNull();
    expect(screen.queryByText(/저장하지 않으며/)).toBeNull();
  });

  it("isExisting: true 응답 시 /apply/complete?state=existing 으로 이동한다", () => {
    render(<Apply />);
    expect(lastMutationOptions?.onSuccess).toBeDefined();
    lastMutationOptions.onSuccess({ isExisting: true, createdAt: new Date() });
    expect(mockSetLocation).toHaveBeenCalledWith("/apply/complete?state=existing");
  });

  it("신규 응답 시 completionToken 및 customerToken과 함께 /apply/complete 로 이동한다", () => {
    render(<Apply />);
    expect(lastMutationOptions?.onSuccess).toBeDefined();
    lastMutationOptions.onSuccess({
      isExisting: false,
      id: "lead-1",
      createdAt: new Date(),
      completionToken: "tok-comp",
      customerToken: "tok-cust",
    });
    expect(mockSetLocation).toHaveBeenCalledWith("/apply/complete?token=tok-comp&customer=tok-cust");
  });
});
