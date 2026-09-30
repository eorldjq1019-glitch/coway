/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { ClientErrorsPanel } from "./ClientErrorsPanel";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, options?: any) => {
      if (key === "clientErrors.resetInfo" && options?.days) {
        return `매월 1일 00:00(KST) 초기화 · 다음 초기화까지 ${options.days}일`;
      }
      return key;
    },
  }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    operations: {
      scaleAlerts: {
        list: {
          useQuery: () => ({
            data: [
              {
                id: "2026-09-scale.errors_warn",
                month: "2026-09",
                key: "scale.errors_warn",
                sentAt: "2026-09-06T12:00:00Z",
                count: 3100,
              },
            ],
            refetch: vi.fn(),
          }),
        },
      },
    },
  },
}));

describe("ClientErrorsPanel Component", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders loading and then populates client errors statistics and reset info", async () => {
    const mockSummary = {
      totalCount24h: 42,
      topErrors: [
        {
          id: "err-1",
          message: "Unhandled promise rejection in checkout",
          count: 35,
          lastSeenAt: new Date().toISOString(),
          url: "/checkout",
          buildId: "build-c5",
          userAgent: "Mozilla/5.0",
        },
      ],
      deviceDistribution: {
        desktop: 30,
        mobile: 10,
        tablet: 2,
      },
      scaleStatus: {
        monthKey: "2026-09",
        monthErrors: 3100,
        monthVisitors: 4500,
        errorLimit: 5000,
        visitorLimit: 10000,
        lastNotifiedAt: "2026-09-06T12:00:00Z",
        nextResetDays: 23,
      },
    };

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ ok: true, summary: mockSummary }),
      })
    );

    render(<ClientErrorsPanel />);

    await waitFor(() => {
      expect(screen.getByText("42")).toBeDefined();
    }, { timeout: 5000 });

    expect(screen.getByText("Unhandled promise rejection in checkout")).toBeDefined();
    expect(screen.getByText("35")).toBeDefined();

    // 초기화 안내 및 각주 렌더링 검증
    expect(screen.getByText(/매월 1일 00:00\(KST\) 초기화/)).toBeDefined();
    expect(screen.getByText("clientErrors.scaleFootnote")).toBeDefined();

    // 알림 이력 표 렌더링 검증
    expect(screen.getByText("clientErrors.alertHistoryTitle")).toBeDefined();
    expect(screen.getByText("scale.errors_warn")).toBeDefined();
  }, 15_000);

  it("handles 403 access denied gracefully", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
      })
    );

    render(<ClientErrorsPanel />);

    await waitFor(() => {
      expect(screen.getByText("clientErrors.accessDenied")).toBeDefined();
    }, { timeout: 5000 });
  }, 15_000);
});
