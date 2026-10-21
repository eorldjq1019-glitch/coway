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
    monthKey: "2026-10",
    expectedThisMonth: 360000,
    confirmedThisMonth: 180000,
    contractCount: 4,
    installedCount: 4,
    lastUsageAt: "2026-10-15T10:00:00.000Z",
    missingPriceCount: 0,
    usages: [],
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
    settlementExport: {
      exportRange: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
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
    settlementPolicy: {
      state: {
        useQuery: () => ({
          data: { state: "tier" },
          isLoading: false,
        }),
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

  it("4. 표 구조 검증: 머리 7칸, 첫 행 td 7개, 예상(접수)/확정(계약) 금액 표시, 설치 표기 배제", () => {
    mockUserRole = "president";
    const html = renderToString(<AdminReferralPerformance />);

    expect(html).toContain("<th>코드</th>");
    expect(html).toContain("<th>파트너 / 지점</th>");
    expect(html).toContain("<th>건수</th>");
    expect(html).toContain("<th>이번 달 실적</th>");
    expect(html).toContain("<th>상태</th>");
    expect(html).toContain("<th>최근 유입</th>");
    expect(html).toContain("<th>관리</th>");

    const tbodyHtml = html.match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1] ?? "";
    const trMatch = tbodyHtml.match(/<tr\b[^>]*>([\s\S]*?)<\/tr>/);
    expect(trMatch).not.toBeNull();
    const tdCount = (trMatch?.[1].match(/<td\b/g) || []).length;
    expect(tdCount).toBe(7);

    expect(html).toContain("예상(접수)");
    expect(html).toContain("확정(계약)");
    expect(html).toContain("360,000");
    expect(html).toContain("180,000");
    expect(html).toContain("(계약");
    expect(html).not.toContain("(설치");

    expect(html).not.toContain("합산 월 렌탈료");
    expect(html).not.toContain("월 매출");
  });
});
