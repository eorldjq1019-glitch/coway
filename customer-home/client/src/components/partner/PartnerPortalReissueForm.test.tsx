// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { PartnerPortalReissueForm } from "./PartnerPortalReissueForm";

const mockMutateAsync = vi.fn();
vi.mock("@/lib/trpc", () => ({
  trpc: {
    partnerPortalReissue: {
      request: {
        useMutation: () => ({
          mutateAsync: mockMutateAsync,
          isPending: false,
        }),
      },
    },
  },
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => {
      const dict: Record<string, string> = {
        "partnerPortal.reissue.phoneLabel": "휴대폰 번호",
        "partnerPortal.reissue.phonePlaceholder": "010-0000-0000",
        "partnerPortal.reissue.submitBtn": "새 링크 요청",
        "partnerPortal.reissue.successMsg": "요청을 받았어요. 담당자가 확인한 뒤 새 링크를 보내 드려요.",
      };
      return dict[key] || key;
    },
  }),
}));

describe("PartnerPortalReissueForm", () => {
  beforeEach(() => {
    cleanup();
    mockMutateAsync.mockReset();
  });

  it("숫자 8자 미만이면 버튼 disabled", () => {
    const { container } = render(<PartnerPortalReissueForm />);
    const btn = screen.getByRole("button", { name: /새 링크 요청/i }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);

    const input = container.querySelector("#reissue-phone") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "010123" } });
    expect(btn.disabled).toBe(true);

    fireEvent.change(input, { target: { value: "01012345" } });
    expect(btn.disabled).toBe(false);
  });

  it("번호 입력 → 버튼 → mutation 호출 → 성공 문구 표시", async () => {
    mockMutateAsync.mockResolvedValueOnce({ ok: true });
    const { container } = render(<PartnerPortalReissueForm />);

    const input = container.querySelector("#reissue-phone") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "010-1234-5678" } });

    const btn = screen.getByRole("button", { name: /새 링크 요청/i });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith({ phone: "010-1234-5678" });
    });

    await waitFor(() => {
      expect(
        screen.getByText("요청을 받았어요. 담당자가 확인한 뒤 새 링크를 보내 드려요.")
      ).toBeTruthy();
    });
  });
});
