import React from "react";
(globalThis as any).React = React;
import { renderToString } from "react-dom/server";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ROLE_RANK } from "@shared/roles";

let mockUserRole = "manager";

const mockPerformanceItems = [
  {
    code: "TEST-CODE-100",
    label: "우수 파트너",
    ownerName: "김철수",
    enabled: true,
    usageCount: 12,
    totalMonthly: 450000,
    recentUsages: [],
    createdAt: null,
  },
];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      reward: { getForLead: { invalidate: vi.fn() }, listPending: { invalidate: vi.fn() } },
      rewardSettlement: { partnerHistory: { invalidate: vi.fn() }, listAdjustments: { invalidate: vi.fn() } },
      partnerSettlement: { listForMonth: { invalidate: vi.fn() } },
    }),
    admin: {
      me: {
        useQuery: () => ({
          data: { role: mockUserRole },
          isLoading: false,
        }),
      },
    },
    partnerAdmin: {
      referralPerformance: {
        useQuery: () => ({
          data: mockPerformanceItems,
          isLoading: false,
          refetch: vi.fn(),
        }),
      },
      changeReferralCode: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    partnerSettlement: {
      listForMonth: {
        useQuery: () => ({ data: { items: [], monthly: null }, isLoading: false }),
      },
    },
    reward: {
      getForLead: { useQuery: () => ({ data: { track: null } }) },
      listPending: { useQuery: () => ({ data: [] }) },
      request: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      approve: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      reject: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      cancel: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    rewardSettlement: {
      listAdjustments: { useQuery: () => ({ data: [] }) },
      partnerHistory: { useQuery: () => ({ data: [] }) },
      setPartnerPaid: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      cancelConfirmed: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      resolveAdjustment: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
  },
}));

vi.mock("./AdminShell", () => ({
  default: ({ children }: any) => <div data-testid="admin-shell">{children}</div>,
}));
vi.mock("@/components/admin/AdminPartnerCodeIssuer", () => ({
  AdminPartnerCodeIssuer: () => <div data-testid="code-issuer" />,
}));
vi.mock("@/components/admin/AdminCommissionTableCard", () => ({
  AdminCommissionTableCard: () => <div data-testid="commission-card" />,
}));
vi.mock("@/components/admin/AdminReferralSettlementCard", () => ({
  AdminReferralSettlementCard: () => <div data-testid="settlement-card" />,
}));
vi.mock("@/components/admin/SettlementBoard", () => ({
  SettlementBoard: () => <div data-testid="settlement-board" />,
}));
vi.mock("@/components/admin/AttributionDisputes", () => ({
  AttributionDisputes: () => <div data-testid="disputes" />,
}));

import AdminReferralPerformance from "./AdminReferralPerformance";

describe("AdminReferralPerformance M5 Permission Tests", () => {
  beforeEach(() => {
    mockUserRole = "manager";
  });

  it("1. M5 manager: 추천인 코드 변경 버튼 미표시 (rank 2 < 4)", () => {
    mockUserRole = "manager";
    const isPresidentOrAbove = (ROLE_RANK[mockUserRole] ?? 0) >= (ROLE_RANK.president ?? 4);
    expect(isPresidentOrAbove).toBe(false);

    const html = renderToString(<AdminReferralPerformance />);
    expect(html).toContain("TEST-CODE-100");
    expect(html).not.toContain("코드 변경");
  });

  it("2. M5 president: 추천인 코드 변경 버튼 표시 (rank 4 >= 4)", () => {
    mockUserRole = "president";
    const isPresidentOrAbove = (ROLE_RANK[mockUserRole] ?? 0) >= (ROLE_RANK.president ?? 4);
    expect(isPresidentOrAbove).toBe(true);

    const html = renderToString(<AdminReferralPerformance />);
    expect(html).toContain("TEST-CODE-100");
    expect(html).toContain("코드 변경");
  });

  it("3. M5 super_admin: 추천인 코드 변경 버튼 표시 (rank 5 >= 4)", () => {
    mockUserRole = "super_admin";
    const isPresidentOrAbove = (ROLE_RANK[mockUserRole] ?? 0) >= (ROLE_RANK.president ?? 4);
    expect(isPresidentOrAbove).toBe(true);

    const html = renderToString(<AdminReferralPerformance />);
    expect(html).toContain("코드 변경");
  });
});
