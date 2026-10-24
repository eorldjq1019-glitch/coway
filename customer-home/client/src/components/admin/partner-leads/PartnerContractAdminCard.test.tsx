// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PartnerContractAdminCard } from "./PartnerContractAdminCard";

const mockContractData: any = {
  status: "none",
  url: null,
  sentAt: null,
  signedAt: null,
  documentUrl: null,
};

const mockMutate = vi.fn();
const mockRefetch = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    partnerAdmin: {
      contractView: {
        useQuery: () => ({
          data: mockContractData,
          refetch: mockRefetch,
        }),
      },
      setContract: {
        useMutation: (opts: any) => ({
          mutate: (input: any) => {
            mockMutate(input);
            opts?.onSuccess?.();
          },
          isPending: false,
        }),
      },
    },
  },
}));

describe("PartnerContractAdminCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockContractData.status = "none";
    mockContractData.url = null;
    mockContractData.sentAt = null;
    mockContractData.signedAt = null;
    mockContractData.documentUrl = null;
  });

  it("미승인이면 카드 없음", () => {
    const { container } = render(
      <PartnerContractAdminCard
        partnerId="p1"
        isManagerOrAbove={true}
        approvalStatus="pending"
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("매니저 미만이면 카드 없음", () => {
    const { container } = render(
      <PartnerContractAdminCard
        partnerId="p1"
        isManagerOrAbove={false}
        approvalStatus="approved"
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("http 링크 저장 시 오류 문구 표시", () => {
    render(
      <PartnerContractAdminCard
        partnerId="p1"
        isManagerOrAbove={true}
        approvalStatus="approved"
      />
    );

    const input = screen.getByPlaceholderText("https://...");
    fireEvent.change(input, { target: { value: "http://insecure.com" } });

    const btn = screen.getByText("링크 저장(발송 표시)");
    fireEvent.click(btn);

    expect(screen.getByText("올바른 https 링크를 입력해주세요.")).toBeDefined();
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it("signed 면 '서명 완료'와 서명일 표시", () => {
    mockContractData.status = "signed";
    mockContractData.signedAt = "2026-10-24T00:00:00.000Z";
    mockContractData.documentUrl = "https://example.com/doc.pdf";

    render(
      <PartnerContractAdminCard
        partnerId="p1"
        isManagerOrAbove={true}
        approvalStatus="approved"
      />
    );

    expect(screen.getAllByText("서명 완료").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/서명일시:/)).toBeDefined();
    const docLink = screen.getByText("서명본 열기");
    expect(docLink.getAttribute("href")).toBe("https://example.com/doc.pdf");
    expect(docLink.getAttribute("target")).toBe("_blank");
    expect(docLink.getAttribute("rel")).toContain("noopener");
  });
});
