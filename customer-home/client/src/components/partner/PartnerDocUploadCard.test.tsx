// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { PartnerDocUploadCard } from "./PartnerDocUploadCard";

const mockUseQuery = vi.fn();
const mockUseMutation = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    partnerPortal: {
      docs: {
        useQuery: (...args: any[]) => mockUseQuery(...args),
      },
      uploadDoc: {
        useMutation: (...args: any[]) => mockUseMutation(...args),
      },
    },
  },
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

describe("PartnerDocUploadCard", () => {
  it("서버 오류(플래그 꺼짐) 시 카드를 렌더링하지 않는다 (null)", () => {
    mockUseQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      isFetching: false,
    });
    mockUseMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });

    const { container } = render(<PartnerDocUploadCard token="tok-1" />);
    expect(container.firstChild).toBeNull();
  });

  it("정상 로드 시 안내 문구, 종류 선택, 제출 목록이 표시된다", () => {
    mockUseQuery.mockReturnValue({
      data: [
        {
          id: "d1",
          partnerId: "p1",
          docType: "id_card",
          status: "submitted",
          uploadedAt: new Date("2026-10-24T12:00:00Z"),
        },
        {
          id: "d2",
          partnerId: "p1",
          docType: "bank_book",
          status: "rejected",
          rejectionReason: "통장 식별 불가",
          uploadedAt: new Date("2026-10-24T12:00:00Z"),
        },
      ],
      isLoading: false,
      isError: false,
      isFetching: false,
    });
    mockUseMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });

    render(<PartnerDocUploadCard token="tok-1" />);

    expect(screen.getByText("서류 제출")).toBeDefined();
    expect(screen.getByText(/신분증은 주민등록번호 뒷자리를 가리고 올려 주세요/)).toBeDefined();
    expect(screen.getByText("확인 중")).toBeDefined();
    expect(screen.getByText("반려")).toBeDefined();
    expect(screen.getByText(/통장 식별 불가/)).toBeDefined();
  });
});
