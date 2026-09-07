import React from "react";
(globalThis as any).React = React;
import { renderToString } from "react-dom/server";
import { describe, it, expect, vi } from "vitest";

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
          data: {
            code: "TEST-CODE-100",
            stats: {
              leads: 2,
              contracts: 1,
              commissionTotal: 50000,
              pendingCommission: 15000,
              visitors: 2,
            },
            monthlySettlements: [],
          },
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
});
