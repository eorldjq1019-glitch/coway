import React from "react";
(globalThis as any).React = React;
import { renderToString } from "react-dom/server";
import { describe, it, expect, vi } from "vitest";

let mockSummaryData: any = {
  code: "TEST-CODE-100",
  stats: {
    leads: 2,
    contracts: 1,
    commissionTotal: 50000,
    pendingCommission: 15000,
    visitors: 2,
    commissionIsEstimate: true,
  },
  monthlySettlements: [
    {
      month: "2026-10",
      contracts: 1,
      grossAmount: 50000,
      withholdingTax: 1650,
      netAmount: 48350,
      status: "scheduled",
    },
  ],
};

let mockReviewStatusData: any = {
  reviewStatus: "approved",
  idVerified: true,
  bankAccountVerified: true,
  trainingCompleted: true,
  reviewedAt: "2026-10-20T00:00:00.000Z",
};

vi.mock("wouter", () => ({
  useRoute: (pattern: string) => {
    if (pattern.includes("/partner/p/:token")) {
      return [true, { token: "mock-test-token" }];
    }
    return [false, null];
  },
  useLocation: () => ["/partner/p/mock-test-token", vi.fn()],
}));

vi.mock("@/components/partner/PartnerBankAccountCard", () => ({
  PartnerBankAccountCard: () => <div data-testid="bank-card">Bank Card</div>,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    partnerPortal: {
      summary: {
        useQuery: () => ({
          data: mockSummaryData,
          isError: false,
          isLoading: false,
        }),
      },
      inbox: {
        useQuery: () => ({
          data: [
            {
              id: "lead-1",
              maskedName: "홍*동",
              createdAt: "2026-09-04T12:00:00.000Z",
              status: "contract",
            },
            {
              id: "lead-2",
              maskedName: "김*수",
              createdAt: "2026-09-05T09:30:00.000Z",
              status: "consulting",
            },
          ],
          isError: false,
          isLoading: false,
        }),
      },
      reviewStatus: {
        useQuery: () => ({
          data: mockReviewStatusData,
          isError: false,
          isLoading: false,
        }),
      },
      docs: {
        useQuery: () => ({
          data: [],
          isError: false,
          isLoading: false,
        }),
      },
      uploadDoc: {
        useMutation: () => ({
          mutateAsync: vi.fn(),
          isPending: false,
        }),
      },
    },
  },
}));

import PartnerPortal from "./PartnerPortal";

describe("M43: PartnerPortal client render tests", () => {
  it("renders partner code and calculated commissionTotal from server", () => {
    const html = renderToString(<PartnerPortal />);
    expect(html).toContain("TEST-CODE-100");
    expect(html).toContain("50,000");
    expect(html).toContain("Bank Card");
  });

  it("renders inbox items with maskedName, createdAt date, and status", () => {
    const html = renderToString(<PartnerPortal />);
    expect(html).toContain("홍*동");
    expect(html).toContain("2026-09-04");
    expect(html).toContain("contract");

    expect(html).toContain("김*수");
    expect(html).toContain("2026-09-05");
    expect(html).toContain("consulting");
  });

  it("renders estimated settlement badge when commissionIsEstimate is true", () => {
    mockSummaryData = {
      ...mockSummaryData,
      stats: { ...mockSummaryData.stats, commissionIsEstimate: true },
    };
    const html = renderToString(<PartnerPortal />);
    expect(html).toContain("정산 확정 전(추정치)");
  });

  it("does not render estimated settlement badge when commissionIsEstimate is false", () => {
    mockSummaryData = {
      ...mockSummaryData,
      stats: { ...mockSummaryData.stats, commissionIsEstimate: false },
    };
    const html = renderToString(<PartnerPortal />);
    expect(html).not.toContain("정산 확정 전(추정치)");
  });

  it("PL-PT1: renders pendingCommission, reviewStatus, referralLink, and monthlySettlements cards", () => {
    mockSummaryData = {
      ...mockSummaryData,
      stats: { ...mockSummaryData.stats, pendingCommission: 15000 },
    };
    const html = renderToString(<PartnerPortal />);
    // Pending commission notice
    expect(html).toContain("확정 전 예상 수수료");
    expect(html).toContain("15,000");

    // Review Status card
    expect(html).toContain("파트너 심사 진행 상황");
    expect(html).toContain("승인 완료");

    // Share link card
    expect(html).toContain("내 추천 링크");
    expect(html).toContain("TEST-CODE-100");

    // Monthly settlements card
    expect(html).toContain("월별 정산 내역");
    expect(html).toContain("2026-10");
  });

  it("PL-SJF6: linkLockedByContract is true -> 안내 문구 보이고 PartnerShareLinkCard 없음 / false 또는 없음 -> 카드 보임", () => {
    mockSummaryData = {
      ...mockSummaryData,
      linkLockedByContract: true,
    };
    const lockedHtml = renderToString(<PartnerPortal />);
    expect(lockedHtml).toContain("추천 링크는 전자계약 서명 후 열려요");
    expect(lockedHtml).not.toContain("내 추천 링크");

    mockSummaryData = {
      ...mockSummaryData,
      linkLockedByContract: false,
    };
    const unlockedHtml = renderToString(<PartnerPortal />);
    expect(unlockedHtml).not.toContain("추천 링크는 전자계약 서명 후 열려요");
    expect(unlockedHtml).toContain("내 추천 링크");
  });
});
