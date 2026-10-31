// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InquirySheet } from "./InquirySheet";

const mockSubmitMutate = vi.fn();
const mockGaLead = vi.fn();
let lastMutationOptions: any = null;
let mockConfigData: any = { applyContactMethods: ["전화", "문자", "카카오톡"] };

vi.mock("wouter", () => ({
  useLocation: () => ["", vi.fn()],
}));

vi.mock("@/lib/ga4", () => ({
  gaLead: () => mockGaLead(),
}));

vi.mock("@/lib/track", () => ({
  track: vi.fn(),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      submitConsultation: {
        useMutation: (opts?: any) => {
          lastMutationOptions = opts;
          return {
            mutate: (payload: any) => {
              mockSubmitMutate(payload);
            },
            isPending: false,
          };
        },
      },
      config: {
        useQuery: () => ({ data: mockConfigData, isLoading: false }),
      },
      track: {
        useMutation: () => ({ mutate: vi.fn() }),
      },
    },
  },
}));

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({ referralCode: "REF-LP2", utmSource: "facebook" }),
  getVisitorId: () => "visitor-lp2",
  isReferralVerified: () => true,
}));

describe("InquirySheet onDone (PL-JT4 / PL-LP2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lastMutationOptions = null;
    mockConfigData = { applyContactMethods: ["전화", "문자", "카카오톡"] };
  });

  afterEach(cleanup);

  it("InquirySheet: submits valid form with single idempotencyKey, succeeds with gaLead and onDone callback", async () => {
    const handleDone = vi.fn();
    const handleClose = vi.fn();
    const { container } = render(<InquirySheet open={true} onClose={handleClose} onDone={handleDone} />);

    const nameInput = container.querySelector('input[name="name"]') as HTMLInputElement;
    const phoneInput = container.querySelector('input[name="phone"]') as HTMLInputElement;
    const timeRadio = container.querySelector('input[name="time"][value="오전 9시~12시"]') as HTMLInputElement;
    const consentBox = container.querySelector('#consent-checkbox-privacy') as HTMLInputElement;

    fireEvent.change(nameInput, { target: { value: "홍길동" } });
    fireEvent.change(phoneInput, { target: { value: "01012345678" } });
    fireEvent.click(timeRadio);
    fireEvent.click(consentBox);

    const submitBtn = screen.getByRole("button", { name: /문의 남기기/i });
    fireEvent.click(submitBtn);

    expect(mockSubmitMutate).toHaveBeenCalledTimes(1);
    const firstCallKey = mockSubmitMutate.mock.calls[0][0].idempotencyKey;
    expect(firstCallKey).toBeDefined();

    // 같은 시트에서 다시 눌러도 키 동일
    fireEvent.click(submitBtn);
    expect(mockSubmitMutate.mock.calls[1][0].idempotencyKey).toBe(firstCallKey);

    // 성공 콜백 테스트
    lastMutationOptions.onSuccess({ completionToken: "tok1", customerToken: "cust1" });
    expect(mockGaLead).toHaveBeenCalledTimes(1);
    expect(handleClose).toHaveBeenCalledTimes(1);
    expect(handleDone).toHaveBeenCalledWith({
      state: "sent",
      summary: {
        name: "홍길동",
        phone: "010-1234-5678",
        time: "오전 9시~12시",
        via: "전화",
      },
    });

    // isExisting 분기
    lastMutationOptions.onSuccess({ isExisting: true });
    expect(handleDone).toHaveBeenCalledWith({
      state: "existing",
      summary: {
        name: "홍길동",
        phone: "010-1234-5678",
        time: "오전 9시~12시",
        via: "전화",
      },
    });
  });
});
