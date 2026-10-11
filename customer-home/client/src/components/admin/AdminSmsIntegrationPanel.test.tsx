/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import React from "react";
import { AdminSmsIntegrationPanel } from "./AdminSmsIntegrationPanel";

const { mockToast } = vi.hoisted(() => ({
  mockToast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("sonner", () => ({
  toast: mockToast,
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, opts?: any) => opts?.defaultValue || key,
  }),
}));

let mockQueryReturn: any = {
  data: [
    {
      key: "solapi_sms",
      valueJson: {
        apiKeyMasked: "abcd••••1234",
        apiSecretMasked: "efgh••••5678",
        senderPhone: "02-1234-5678",
        kakaoPfId: "@coway_test",
      },
    },
  ],
  isLoading: false,
  refetch: vi.fn(),
};

const mockMutate = vi.fn();
let mockMutationReturn: any = {
  mutate: mockMutate,
  isPending: false,
};

vi.mock("@/lib/trpc", () => ({
  trpc: {
    systemConfigs: {
      list: {
        useQuery: () => mockQueryReturn,
      },
      save: {
        useMutation: () => mockMutationReturn,
      },
    },
  },
}));

describe("AdminSmsIntegrationPanel Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockQueryReturn = {
      data: [
        {
          key: "solapi_sms",
          valueJson: {
            apiKeyMasked: "abcd••••1234",
            apiSecretMasked: "efgh••••5678",
            senderPhone: "02-1234-5678",
            kakaoPfId: "@coway_test",
          },
        },
      ],
      isLoading: false,
      refetch: vi.fn(),
    };
    mockMutationReturn = {
      mutate: mockMutate,
      isPending: false,
    };
  });

  afterEach(() => {
    cleanup();
  });

  it("1. 발신번호·채널ID 입력란이 렌더되고 type='password' 가 아님", () => {
    render(<AdminSmsIntegrationPanel />);

    const phoneInput = screen.getByPlaceholderText("발신번호 입력 (예: 02-1234-5678)");
    const kakaoInput = screen.getByPlaceholderText("카카오 채널 검색용 ID (예: @coway)");

    expect(phoneInput).toBeDefined();
    expect(kakaoInput).toBeDefined();
    expect(phoneInput.getAttribute("type")).toBe("text");
    expect(kakaoInput.getAttribute("type")).toBe("text");
    expect(phoneInput.getAttribute("type")).not.toBe("password");
    expect(kakaoInput.getAttribute("type")).not.toBe("password");
    expect((phoneInput as HTMLInputElement).value).toBe("02-1234-5678");
    expect((kakaoInput as HTMLInputElement).value).toBe("@coway_test");
  });

  it("2. 발신번호가 비면 저장이 막히고 에러 안내 표시", () => {
    render(<AdminSmsIntegrationPanel />);

    const phoneInput = screen.getByPlaceholderText("발신번호 입력 (예: 02-1234-5678)");
    fireEvent.change(phoneInput, { target: { value: "   " } });

    const saveBtn = screen.getByText("API 키 저장");
    fireEvent.click(saveBtn);

    expect(mockMutate).not.toHaveBeenCalled();
    expect(mockToast.error).toHaveBeenCalledWith("발신번호를 입력해주세요.");
  });

  it("3. configsQuery 로딩 중에는 저장 버튼이 비활성화되고 클릭 차단됨", () => {
    mockQueryReturn = {
      data: undefined,
      isLoading: true,
      refetch: vi.fn(),
    };

    render(<AdminSmsIntegrationPanel />);

    const saveBtn = screen.getByText("API 키 저장");
    expect(saveBtn.hasAttribute("disabled")).toBe(true);

    fireEvent.click(saveBtn);
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it("4. 토글 안내 배지와 상시 안내문이 올바르게 렌더링됨", () => {
    render(<AdminSmsIntegrationPanel />);

    const notLinkedBadge = screen.getByText("토글로 켜기");
    expect(notLinkedBadge).toBeDefined();
    expect(notLinkedBadge.className).toContain("card-status-badge");
    expect(notLinkedBadge.className).toContain("locked");

    const writeOnlyBadge = screen.getByText("Write-Only");
    expect(writeOnlyBadge).toBeDefined();

    const notice = screen.getByText(
      "문자 발송은 개발자 콘솔의 '상담원 문자 발송' 토글이 켜져야 동작합니다. 광고 문자는 080 수신거부 번호가 있어야 보낼 수 있습니다."
    );
    expect(notice).toBeDefined();
  });
});
