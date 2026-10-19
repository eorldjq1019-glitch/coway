// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, fireEvent, cleanup, screen, act } from "@testing-library/react";
import { AdminPartnerCodeIssuer } from "./AdminPartnerCodeIssuer";
import { FTC_DISCLOSURE_NOTICE } from "@/lib/referralLink";

let clipboardText = "";
const mockClipboardWriteText = vi.fn((txt: string) => {
  clipboardText = txt;
  return Promise.resolve();
});

if (typeof navigator !== "undefined") {
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: mockClipboardWriteText },
    configurable: true,
  });
}

let mutationSuccessCallback: ((res: { code: string }) => void) | null = null;
const mockMutate = vi.fn((params: any) => {
  mutationSuccessCallback?.({ code: "CW9X4K2A" });
});

let mockUnits: Array<{ id: string; name: string; unitType?: string; active?: number | boolean }> = [
  { id: "b-gn", name: "강남지점", unitType: "branch", active: 1 },
];

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    adminOps: {
      organizationUnits: {
        useQuery: () => ({
          data: mockUnits,
          isLoading: false,
        }),
      },
    },
    partnerAdmin: {
      createReferralCode: {
        useMutation: (opts: any) => {
          mutationSuccessCallback = opts?.onSuccess;
          return {
            mutate: mockMutate,
            isPending: false,
          };
        },
      },
    },
  },
}));

describe("AdminPartnerCodeIssuer — 발급 성공 후 코드·고객링크 표시 및 공유 문구 복사", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    clipboardText = "";
    mockUnits = [{ id: "b-gn", name: "강남지점", unitType: "branch", active: 1 }];
  });

  it("1. 발급 전에는 발급 카드 미표시, 발급 성공 후 코드·링크·30일 안내 표시", () => {
    render(<AdminPartnerCodeIssuer />);

    expect(screen.queryByTestId("issued-code-card")).toBeNull();

    // 아코디언 열기 및 지점 선택
    const accordionTrigger = screen.getByText("지점 선택");
    fireEvent.click(accordionTrigger);

    const branchBtn = screen.getByText("강남지점");
    fireEvent.click(branchBtn);

    // 이름 및 전화번호 입력
    const ownerInput = screen.getByLabelText(/이름/);
    fireEvent.change(ownerInput, { target: { value: "홍길동" } });

    const phoneInput = screen.getByLabelText(/전화번호/);
    fireEvent.change(phoneInput, { target: { value: "010-1234-5678" } });

    // 제출
    const submitBtn = screen.getByText("코드 발급하기");
    fireEvent.click(submitBtn);

    expect(mockMutate).toHaveBeenCalledWith({
      branchId: "b-gn",
      ownerName: "홍길동",
      phone: "010-1234-5678",
    });

    // 발급 성공 카드 확인
    const codeCard = screen.getByTestId("issued-code-card");
    expect(codeCard).toBeDefined();

    const codeValue = screen.getByTestId("issued-code-value");
    expect(codeValue.textContent).toBe("CW9X4K2A");

    const customerLink = screen.getByTestId("issued-customer-link");
    expect(customerLink.getAttribute("href")).toContain("/m/CW9X4K2A");

    expect(codeCard.textContent).toContain("30일");
  });

  it("2. 복사 버튼 클릭 시 clipboard.writeText 1회 호출 및 공정위 고지 문구 포함", () => {
    render(<AdminPartnerCodeIssuer />);

    act(() => {
      mutationSuccessCallback?.({ code: "CW9X4K2A" });
    });

    const copyBtn = screen.getByTestId("copy-share-btn");
    expect(copyBtn).toBeDefined();

    fireEvent.click(copyBtn);

    expect(mockClipboardWriteText).toHaveBeenCalledTimes(1);
    expect(clipboardText).toContain("/m/CW9X4K2A");
    expect(clipboardText).toContain(FTC_DISCLOSURE_NOTICE);
    expect(clipboardText).not.toContain("파트너스");
  });

  it("3. 본사 단위(부산지점) 선택지 '(본사)' 표시 및 발급 호출, 비활성 및 타 유형 제외", () => {
    mockUnits = [
      { id: "hq", name: "부산지점", unitType: "headquarters", active: 1 },
      { id: "inact-br", name: "대전지점", unitType: "branch", active: 0 },
      { id: "partner-1", name: "파트너사", unitType: "partner", active: 1 },
      { id: "dealer-1", name: "대리점", unitType: "dealer", active: 1 },
    ];

    render(<AdminPartnerCodeIssuer />);

    const accordionTrigger = screen.getByText("지점 선택");
    fireEvent.click(accordionTrigger);

    const hqOption = screen.getByText("부산지점 (본사)");
    expect(hqOption).toBeDefined();
    expect(screen.queryByText("대전지점")).toBeNull();
    expect(screen.queryByText("파트너사")).toBeNull();
    expect(screen.queryByText("대리점")).toBeNull();

    fireEvent.click(hqOption);

    const ownerInput = screen.getByLabelText(/이름/);
    fireEvent.change(ownerInput, { target: { value: "홍길동" } });

    const phoneInput = screen.getByLabelText(/전화번호/);
    fireEvent.change(phoneInput, { target: { value: "010-1234-5678" } });

    const submitBtn = screen.getByText("코드 발급하기");
    expect((submitBtn as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(submitBtn);

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith({
      branchId: "hq",
      ownerName: "홍길동",
      phone: "010-1234-5678",
    });
  });
});

