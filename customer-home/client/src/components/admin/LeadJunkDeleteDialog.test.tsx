/** @vitest-environment jsdom */
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { BulkActionBar } from "./BulkActionBar";
import { LeadJunkDeleteDialog } from "./LeadJunkDeleteDialog";
import { LEAD_JUNK_TEXTS } from "@/lib/leadJunkTexts";

let mockRole = "agent";
const mockMutate = vi.fn();
let mockIsPending = false;

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (k: string) => k,
  }),
}));

vi.mock("../../lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      consultations: { invalidate: vi.fn() },
      leadSearch: { invalidate: vi.fn() },
      adminOps: { consultationRequests: { invalidate: vi.fn() } },
      leadInbox: { invalidate: vi.fn() },
    }),
    admin: {
      me: {
        useQuery: () => ({ data: { role: mockRole } }),
      },
      listAssignees: {
        useQuery: () => ({ data: [] }),
      },
    },
    leadSearch: {
      bulkUpdate: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    leadJunk: {
      remove: {
        useMutation: () => ({
          mutate: (...args: any[]) => {
            mockIsPending = true;
            mockMutate(...args);
          },
          get isPending() {
            return mockIsPending;
          },
        }),
      },
    },
  },
}));

describe("DEL1: LeadJunkDeleteDialog & BulkActionBar UI tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRole = "agent";
    mockIsPending = false;
  });

  afterEach(() => {
    cleanup();
  });

  it("① super_admin 아니면 삭제 버튼 없음", () => {
    mockRole = "agent";
    const { rerender } = render(
      <BulkActionBar selectedIds={["lead-1"]} onClearSelection={vi.fn()} />
    );
    expect(screen.queryByTestId("lead-junk-delete-btn")).toBeNull();

    mockRole = "manager";
    rerender(<BulkActionBar selectedIds={["lead-1"]} onClearSelection={vi.fn()} />);
    expect(screen.queryByTestId("lead-junk-delete-btn")).toBeNull();

    mockRole = "super_admin";
    rerender(<BulkActionBar selectedIds={["lead-1"]} onClearSelection={vi.fn()} />);
    expect(screen.getByTestId("lead-junk-delete-btn")).toBeDefined();
  });

  it("② 사유 미선택이면 확인 비활성, 사유 선택 시 활성화", () => {
    render(
      <LeadJunkDeleteDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedIds={["lead-1"]}
      />
    );

    const confirmBtn = screen.getByTestId("lead-junk-confirm-btn") as HTMLButtonElement;
    expect(confirmBtn.disabled).toBe(true);

    fireEvent.click(screen.getByText(LEAD_JUNK_TEXTS.reasonTest));
    expect(confirmBtn.disabled).toBe(false);
  });

  it("③ 확인 시 mutate 1회(빠른 두 번 클릭에도 1회)", () => {
    render(
      <LeadJunkDeleteDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedIds={["lead-1"]}
      />
    );

    const confirmBtn = screen.getByTestId("lead-junk-confirm-btn") as HTMLButtonElement;
    fireEvent.click(screen.getByText(LEAD_JUNK_TEXTS.reasonTest));
    expect(confirmBtn.disabled).toBe(false);

    fireEvent.click(confirmBtn);
    fireEvent.click(confirmBtn);

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        ids: ["lead-1"],
        reason: "test",
      }),
      expect.anything()
    );
  });
});
