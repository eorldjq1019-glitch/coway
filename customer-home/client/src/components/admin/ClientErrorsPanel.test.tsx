/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { ClientErrorsPanel } from "./ClientErrorsPanel";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

describe("ClientErrorsPanel Component", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders loading and then populates client errors statistics", async () => {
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
    });

    expect(screen.getByText("Unhandled promise rejection in checkout")).toBeDefined();
    expect(screen.getByText("35")).toBeDefined();
  });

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
    });
  });
});
