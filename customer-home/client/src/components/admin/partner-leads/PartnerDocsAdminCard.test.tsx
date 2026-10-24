// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PartnerDocsAdminCard } from "./PartnerDocsAdminCard";
import { trpc } from "@/lib/trpc";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    partnerAdmin: {
      partnerDocsView: {
        useQuery: vi.fn(),
      },
      reviewPartnerDoc: {
        useMutation: vi.fn(),
      },
    },
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("PartnerDocsAdminCard", () => {
  const mockMutate = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (trpc.partnerAdmin.reviewPartnerDoc.useMutation as any).mockReturnValue({
      mutate: mockMutate,
      isLoading: false,
    });
  });

  it("does not render if isManagerOrAbove is false", () => {
    (trpc.partnerAdmin.partnerDocsView.useQuery as any).mockReturnValue({
      data: [],
      isLoading: false,
    });

    const { container } = render(
      <PartnerDocsAdminCard partnerId="p1" isManagerOrAbove={false} />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders docs list properly", () => {
    (trpc.partnerAdmin.partnerDocsView.useQuery as any).mockReturnValue({
      data: [
        {
          id: "doc-1",
          docType: "id_card",
          status: "submitted",
          uploadedAt: "2026-10-24T10:00:00Z",
          viewUrl: "https://r2.example.com/doc-1?signed=true",
        },
      ],
      isLoading: false,
    });

    render(<PartnerDocsAdminCard partnerId="p1" isManagerOrAbove={true} />);

    expect(screen.getByText("제출 서류 심사")).toBeDefined();
    expect(screen.getByText("신분증")).toBeDefined();
    expect(screen.getByText("확인 중")).toBeDefined();
    expect(screen.getByText("원본 보기")).toBeDefined();
  });

  it("disables reject confirmation button when rejection reason is empty", () => {
    (trpc.partnerAdmin.partnerDocsView.useQuery as any).mockReturnValue({
      data: [
        {
          id: "doc-1",
          docType: "id_card",
          status: "submitted",
          uploadedAt: "2026-10-24T10:00:00Z",
          viewUrl: "https://r2.example.com/doc-1?signed=true",
        },
      ],
      isLoading: false,
    });

    const { container } = render(<PartnerDocsAdminCard partnerId="p1" isManagerOrAbove={true} />);

    // Click '반려' button in the row
    const buttons = container.querySelectorAll("button");
    const rejectBtn = Array.from(buttons).find((b) => b.textContent?.includes("반려"));
    expect(rejectBtn).toBeDefined();
    if (rejectBtn) fireEvent.click(rejectBtn);

    // Now '반려 확정' button should be disabled because reason is empty
    const confirmRejectBtn = screen.getByText("반려 확정") as HTMLButtonElement;
    expect(confirmRejectBtn.disabled).toBe(true);

    // Type rejection reason
    const input = screen.getByPlaceholderText(/반려 사유/);
    fireEvent.change(input, { target: { value: "주민번호 뒷자리가 보입니다." } });

    expect(confirmRejectBtn.disabled).toBe(false);

    // Click confirm
    fireEvent.click(confirmRejectBtn);
    expect(mockMutate).toHaveBeenCalledWith({
      partnerId: "p1",
      docId: "doc-1",
      status: "rejected",
      rejectionReason: "주민번호 뒷자리가 보입니다.",
    });
  });
});
