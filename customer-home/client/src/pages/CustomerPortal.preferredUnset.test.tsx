// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";

const mockState = {
  portalQuery: { data: null as any, isLoading: false, error: null as any, refetch: vi.fn() },
  productsQuery: { data: [] as any[], isLoading: false, error: null as any },
};

vi.mock("wouter", () => ({
  useRoute: () => [true, { token: "token_abc123" }],
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => {
      const dict: Record<string, string> = {
        "portal.preferredTimeLabel": "상담 희망 시간",
        "portal.preferredTimeUnset": "상담 시 담당자와 정해요",
        "portal.welcomeName": "홍길동 고객",
        "portal.welcomeTitleLine1": "환영합니다",
        "portal.welcomeTitleLine2": "상담 안내",
        "portal.stageTitle": "현재 상담 단계",
        "portal.selectedPlanLabel": "선택 플랜",
        "portal.selectedPlanVal": "1개 제품",
        "portal.preferredChannelLabel": "선호 안내 채널",
      };
      return dict[key] ?? key;
    },
    lang: "ko",
  }),
}));

vi.mock("@/components/portal/SatisfactionCard", () => ({ SatisfactionCard: () => null }));
vi.mock("@/components/portal/PortalQuoteCard", () => ({ PortalQuoteCard: () => null }));
vi.mock("@/components/portal/PortalPenaltyCalculator", () => ({ PortalPenaltyCalculator: () => null }));
vi.mock("@/components/portal/PortalMessages", () => ({ PortalMessages: () => null }));
vi.mock("@/components/portal/RemoteInstallRequest", () => ({ RemoteInstallRequest: () => null }));
vi.mock("@/components/home/HowItWorks", () => ({ HowItWorks: () => null }));
vi.mock("@/components/portal/PortalHqStatus", () => ({ PortalHqStatus: () => null }));
vi.mock("@/components/portal/PortalIntakeForm", () => ({ PortalIntakeForm: () => null }));
vi.mock("@/components/portal/PortalReissueLinkSection", () => ({ PortalReissueLinkSection: () => null }));
vi.mock("@/components/portal/PortalCustomerActions", () => ({ PortalCustomerActions: () => null }));
vi.mock("@/components/home/SiteFooter", () => ({ SiteFooter: () => null }));
vi.mock("@/hooks/useProductImageFallback", () => ({
  useProductImageFallback: () => ({ onError: () => () => {} }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    consultationPortal: {
      get: { useQuery: () => mockState.portalQuery },
      reschedule: { useMutation: () => ({ mutate: vi.fn() }) },
      requestCancel: { useMutation: () => ({ mutate: vi.fn() }) },
      requestDeletion: { useMutation: () => ({ mutate: vi.fn() }) },
    },
    products: {
      published: { useQuery: () => mockState.productsQuery },
    },
  },
}));

import CustomerPortal from "./CustomerPortal";

describe("CustomerPortal preferredTimeUnset display", () => {
  beforeEach(() => {
    cleanup();
    document.body.innerHTML = "";
  });

  it("renders notice text and no date string when preferredTimeUnset is true", () => {
    const specificDate = new Date("2026-11-15T14:30:00Z");
    mockState.portalQuery = {
      data: {
        name: "홍길동",
        leadStage: "new",
        preferredAt: specificDate.toISOString(),
        preferredChannel: "kakao",
        planJson: {
          productIds: [],
          monthlyTotal: 30000,
          preferredTimeUnset: true,
        },
      },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    };

    const { getByText, queryByText } = render(<CustomerPortal />);
    expect(getByText("상담 시 담당자와 정해요")).toBeDefined();
    const dateFormatted = specificDate.toLocaleString("ko-KR");
    expect(queryByText(dateFormatted)).toBeNull();
  });

  it("renders formatted date string when preferredTimeUnset is not true", () => {
    const specificDate = new Date("2026-11-15T14:30:00Z");
    mockState.portalQuery = {
      data: {
        name: "홍길동",
        leadStage: "new",
        preferredAt: specificDate.toISOString(),
        preferredChannel: "kakao",
        planJson: {
          productIds: [],
          monthlyTotal: 30000,
        },
      },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    };

    const { getByText, queryByText } = render(<CustomerPortal />);
    const dateFormatted = specificDate.toLocaleString("ko-KR");
    expect(getByText(dateFormatted)).toBeDefined();
    expect(queryByText("상담 시 담당자와 정해요")).toBeNull();
  });
});
