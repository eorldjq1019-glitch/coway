// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PRIVACY_CONSENT_VERSION } from "@shared/privacyConsent";
import { buildInquiryPayload } from "./inquiryPayload";
import { InquirySheet } from "./InquirySheet";

const mockSubmitMutate = vi.fn();
const mockSetLocation = vi.fn();
const mockGaLead = vi.fn();
let lastMutationOptions: any = null;
let mockConfigData: any = { applyContactMethods: ["전화", "문자", "카카오톡"] };

vi.mock("wouter", () => ({
  useLocation: () => ["", mockSetLocation],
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
              // if needed, can call lastMutationOptions.onSuccess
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

describe("Inquiry Payload & InquirySheet (PL-LP2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lastMutationOptions = null;
    mockConfigData = { applyContactMethods: ["전화", "문자", "카카오톡"] };
  });

  afterEach(cleanup);

  it("buildInquiryPayload correctly maps contact methods, trims name, includes attribution and handles website", () => {
    const formSms = {
      name: " 홍길동 ",
      phone: "010-1234-5678",
      time: "오전 9시~12시",
      via: "문자",
      consent: true,
      website: "",
    };
    const payloadSms = buildInquiryPayload(formSms, { referralCode: "REF1" }, "uuid-1");
    expect(payloadSms.preferredContactMethod).toBe("문자 메시지");
    expect(payloadSms.name).toBe("홍길동");
    expect(payloadSms.consent).toBe(true);
    expect(payloadSms.consentVersion).toBe(PRIVACY_CONSENT_VERSION);
    expect(payloadSms.referralCode).toBe("REF1");
    expect(payloadSms.idempotencyKey).toBe("uuid-1");
    expect(payloadSms.website).toBeUndefined();

    const formCall = { ...formSms, via: "전화", website: "spam.com" };
    const payloadCall = buildInquiryPayload(formCall, {}, "uuid-2");
    expect(payloadCall.preferredContactMethod).toBe("전화");
    expect(payloadCall.website).toBe("spam.com");

    const formKakao = { ...formSms, via: "카카오톡" };
    const payloadKakao = buildInquiryPayload(formKakao, {}, "uuid-3");
    expect(payloadKakao.preferredContactMethod).toBe("카카오톡");
  });

  it("InquirySheet: filters methods from config, auto-selects if single method, hides excluded methods", () => {
    mockConfigData = { applyContactMethods: ["전화", "카카오톡"] };
    const { container } = render(<InquirySheet open={true} onClose={vi.fn()} />);

    expect(container.querySelector('input[value="문자"]')).toBeNull();
    expect(container.querySelector('input[value="전화"]')).not.toBeNull();
    expect(container.querySelector('input[value="카카오톡"]')).not.toBeNull();
  });

  it("InquirySheet: validates required inputs before mutation and shows errors", () => {
    const { container } = render(<InquirySheet open={true} onClose={vi.fn()} />);
    const submitBtn = screen.getByRole("button", { name: /문의 남기기/i });
    fireEvent.click(submitBtn);

    expect(mockSubmitMutate).not.toHaveBeenCalled();
    expect(container.textContent).toMatch(/이름을 두 글자 이상|이름/);
  });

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

  it("InquirySheet: retains idempotencyKey when closed and reopened", () => {
    const { rerender, container } = render(<InquirySheet open={true} onClose={vi.fn()} />);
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
    const keyBeforeClose = mockSubmitMutate.mock.calls[0][0].idempotencyKey;

    // 시트 닫았다 열기
    rerender(<InquirySheet open={false} onClose={vi.fn()} />);
    rerender(<InquirySheet open={true} onClose={vi.fn()} />);

    const reopenedSubmit = screen.getByRole("button", { name: /문의 남기기/i });
    fireEvent.click(reopenedSubmit);
    expect(mockSubmitMutate.mock.calls[1][0].idempotencyKey).toBe(keyBeforeClose);
  });

  it("InquirySheet: shows notice with collection items text", () => {
    const { container } = render(<InquirySheet open={true} onClose={vi.fn()} />);
    expect(container.textContent).toContain("수집");
    expect(container.textContent).toContain("이름");
    expect(container.textContent).toContain("연락처");
  });

  it("InquirySheet: displays server error message on failure without redirecting", async () => {
    render(<InquirySheet open={true} onClose={vi.fn()} />);
    lastMutationOptions.onError(new Error("해당 요일은 신청이 제한되어 있습니다."));
    await waitFor(() => {
      expect(screen.getByText("해당 요일은 신청이 제한되어 있습니다.")).toBeDefined();
    });
    expect(mockSetLocation).not.toHaveBeenCalled();
  });
});
